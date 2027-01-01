// Turns a completed Stripe payment into a project and the buyer's account. The signature check is
// the only security; Stripe redelivers until a 2xx, so the database refuses duplicate sessions.

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { rawBody } from '../lib/utils/http/BodyUtility.js'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { briefId, idOf, quoted, stamped } from '../lib/utils/stripe/SessionFieldUtility.js'
import { notice, sendNotice } from '../lib/services/mail/NoticeService.js'
import { markLead } from '../lib/services/leads/LeadRecordService.js'
import { markLead as markSpineLead } from '../lib/services/leads/LeadSpineService.js'
import { openBuyerAccount } from '../lib/services/auth/BuyerService.js'
import { buyerEmail } from '../lib/services/stripe/StripeSessionService.js'
import { laterLines, settleProposal } from '../lib/services/stripe/StripeProposalService.js'
import {
  BUILD_PRICE_CENTS,
  MONTHLY_PRICE_CENTS,
} from '../src/constants/checkout/PricingConstants.js'
import { paidAt, report } from '../lib/services/stripe/SaleReportService.js'

// Raw bytes: the signature covers what was sent, not the parsed object.
export const config = { api: { bodyParser: false } }

const SIGNING_SECRET = process.env.STRIPE_WEBHOOK_SECRET || ''
const STRIPE_SECRET = process.env.STRIPE_SECRET_KEY || ''
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const RESEND_API_KEY = process.env.RESEND_API_KEY || ''
const SITE_URL = process.env.SITE_URL || 'https://www.taylorurl.com'

// A wider window only widens the replay window.
const TOLERANCE_SECONDS = 300

// Resend forgets a key a day after its first send, and Stripe redelivers for three. An event younger
// than this cannot have been announced longer ago than Resend remembers.
const ANNOUNCE_AGAIN_SECONDS = 23 * 60 * 60

/**
 * Whether the Stripe signature matches the body. Any signature in the header
 * may match, since old and new secrets overlap during a rotation.
 */
export function signed(header, body, secret) {
  if (!header || !secret) return false

  const parts = Object.create(null)
  for (const pair of String(header).split(',')) {
    const at = pair.indexOf('=')
    if (at < 1) continue
    const key = pair.slice(0, at).trim()
    const value = pair.slice(at + 1).trim()
    if (key === 'v1') (parts.v1 ||= []).push(value)
    else parts[key] = value
  }

  const stamp = Number(parts.t)
  if (!Number.isFinite(stamp)) return false
  if (Math.abs(Date.now() / 1000 - stamp) > TOLERANCE_SECONDS) return false
  if (!parts.v1?.length) return false

  const expected = createHmac('sha256', secret).update(`${stamp}.${body}`).digest('hex')
  const wanted = Buffer.from(expected, 'utf8')
  return parts.v1.some(offered => {
    const got = Buffer.from(offered, 'utf8')
    return got.length === wanted.length && timingSafeEqual(got, wanted)
  })
}

// `mintClaim` writes a sha256 hex digest and nothing else writes this field.
const CLAIM_SHAPE = /^[0-9a-f]{64}$/

/**
 * Whether this site opened the session. Client sites' charges hit this webhook too, so a session
 * without the claim key, or paying another account, is not a build.
 * @param {object} session The session Stripe sent.
 * @returns {boolean}
 */
export function mintedHere(session) {
  if (session?.transfer_data?.destination || session?.on_behalf_of) return false
  return CLAIM_SHAPE.test(String(session?.metadata?.claim || ''))
}

// Deposit is the build alone, never the subscription total. The amount key is
// left off when unknown: the column takes no nulls and a default applies only to an absent argument.
export function openArgs(session, email) {
  const args = {
    p_email: email,
    p_business_name: session?.metadata?.business_name || null,
    p_customer: idOf(session?.customer),
    p_payment_intent: idOf(session?.payment_intent),
    p_session: typeof session?.id === 'string' ? session.id : null,
    p_subscription: idOf(session?.subscription),
  }
  const build = quoted(session, 'build_cents')
  if (build !== null) args.p_deposit_cents = build
  else if (session?.mode === 'subscription') args.p_deposit_cents = BUILD_PRICE_CENTS
  else if (Number.isInteger(session?.amount_total)) args.p_deposit_cents = session.amount_total
  return args
}

function dollars(cents) {
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

/**
 * The purchase for the notice, built from the same args the row was written
 * from so the mail never quotes a price the record does not hold.
 *
 * @param {object} session The session Stripe sent.
 * @param {object} args What opening the project was told.
 * @param {{project: string|null, brief: string|null}} opened
 * @returns {object} The purchase.
 */
export function purchaseOf(session, args, { project = null, brief = null } = {}) {
  return {
    business: args.p_business_name || null,
    email: args.p_email,
    website: session?.metadata?.website || null,
    buildCents: Number.isInteger(args.p_deposit_cents) ? args.p_deposit_cents : null,
    // A payment session bought a build alone; naming a monthly would invent a charge.
    monthlyCents:
      session?.mode === 'subscription'
        ? (quoted(session, 'monthly_cents') ?? MONTHLY_PRICE_CENTS)
        : null,
    brief,
    project,
    // Both empty for a hand-opened link.
    addons: stamped(session, 'addons'),
    later: laterLines(session) || [],
  }
}

/**
 * The purchase notice. Reply-To is the buyer, so replying reaches them.
 * Exported so the mail console renders the real message.
 *
 * @param {object} purchase The purchase, as `purchaseOf` reads one.
 * @returns {{subject: string, text: string, html: string, replyTo: string}}
 */
export function purchaseNotice(purchase) {
  const rows = [
    ['Business', purchase.business || 'Not given'],
    ['Email', purchase.email],
  ]
  if (purchase.website) rows.push(['Their site', purchase.website])
  rows.push(['Build', purchase.buildCents === null ? 'Not recorded' : dollars(purchase.buildCents)])
  rows.push([
    'Monthly',
    purchase.monthlyCents === null
      ? 'Not on the monthly'
      : `${dollars(purchase.monthlyCents)} a month`,
  ])
  if (purchase.addons) rows.push(['Add-ons', purchase.addons.split(' | ').join(', ')])
  for (const line of purchase.later || []) {
    const period = line.per === 'year' ? 'year' : 'quarter'
    rows.push([line.name, `${dollars(line.cents)} a ${period}, the first one paid today`])
  }
  rows.push([
    'Brief',
    purchase.brief === 'attached'
      ? 'Answered, and on the build'
      : purchase.brief === 'stuck'
        ? 'Answered, and did not attach'
        : 'None with this purchase',
  ])
  if (purchase.project) rows.push(['Project', purchase.project])

  return notice({
    label: 'Purchase',
    subject: `Website bought by ${purchase.business || purchase.email}`,
    rows,
    link: { label: 'Open Payments', url: `${SITE_URL}/console/payments` },
    replyTo: purchase.email,
  })
}

/**
 * The notice that a proposal was paid by two checkouts. Refunds are the studio's to make.
 *
 * @param {{proposal: string, client: string|null, first: string, second: string}} twice
 * @returns {{subject: string, text: string, html: string}}
 */
export function paidTwiceNotice({ proposal, client, first, second }) {
  return notice({
    label: 'Payment',
    subject: `${client || 'A client'} paid one proposal twice`,
    rows: [
      ['Client', client || 'Not given'],
      ['Proposal', proposal],
      ['First checkout', first],
      ['Second checkout', second],
    ],
    body: [
      'Both checkouts were charged, and any monthly subscription each one opened is still running. Nothing has been refunded.',
      'Quarterly and yearly services were opened for the first checkout only.',
      'In Stripe, refund one checkout and cancel its subscription.',
    ].join('\n\n'),
    link: { label: 'Open Payments', url: `${SITE_URL}/console/payments` },
  })
}

/** Sends the double payment notice; false when it has to be tried again. */
async function warnPaidTwice(twice) {
  if (!RESEND_API_KEY) return true
  try {
    await sendNotice(paidTwiceNotice(twice), RESEND_API_KEY, {
      idempotency: `proposal-paid-twice-${twice.second}`,
    })
    return true
  } catch (cause) {
    console.error('stripe-webhook: the double payment notice did not send: %s', cause.message)
    return false
  }
}

/**
 * Sends the purchase notice, once per checkout. Logs instead of throwing, so a
 * mail fault never holds up the payment. No mail key, no send.
 *
 * @param {object} purchase The purchase, as `purchaseOf` reads one.
 * @param {object} session The session it was read from.
 */
async function announce(purchase, session) {
  if (!RESEND_API_KEY) return

  try {
    await sendNotice(purchaseNotice(purchase), RESEND_API_KEY, {
      idempotency: `purchase-${session.id}`,
    })
  } catch (cause) {
    console.error('stripe-webhook: the purchase notice did not send: %s', cause.message)
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: 'Method not allowed.' })
  }

  const body = await rawBody(request)
  if (!signed(request.headers['stripe-signature'], body, SIGNING_SECRET)) {
    return response.status(400).json({ error: 'Bad signature.' })
  }

  let event
  try {
    event = JSON.parse(body)
  } catch {
    return response.status(400).json({ error: 'Malformed body.' })
  }

  // Other events get a 2xx so Stripe stops retrying.
  const opens = ['checkout.session.completed', 'checkout.session.async_payment_succeeded']
  if (!opens.includes(event?.type)) {
    return response.status(200).json({ ok: true, ignored: event?.type || 'unknown' })
  }

  const session = event?.data?.object || {}

  // Client sites' checkouts also arrive here and look like builds.
  if (!mintedHere(session)) {
    return response.status(200).json({ ok: true, ignored: 'not a build checkout' })
  }

  // Bank debits can complete before the money settles.
  if (session.payment_status && session.payment_status !== 'paid') {
    return response.status(200).json({ ok: true, waiting: session.payment_status })
  }

  const email = buyerEmail(session)
  if (!email) {
    console.error('stripe-webhook: a paid session carried no address')
    return response.status(200).json({ ok: true, ignored: 'no address' })
  }

  if (!SERVICE_KEY) {
    console.error('stripe-webhook: no service key, the project was not opened')
    return response.status(500).json({ error: 'Not configured.' })
  }

  const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

  // Account first: `project_open` can only attach a build to an existing account.
  // Not fatal, since the console claims an unattached project on first read.
  const account = await openBuyerAccount(db, {
    email,
    name: session?.customer_details?.name || null,
  })
  if (account.error) {
    console.error('stripe-webhook: the buyer account was not opened', account.error.message)
  }

  const args = openArgs(session, email)
  const { data, error } = await db.rpc('project_open', args)

  if (error || data?.error) {
    // A 500 makes Stripe retry, so a paid project is not lost.
    console.error('stripe-webhook: the project was not opened', error?.message || data?.error)
    return response.status(500).json({ error: 'The project was not opened.' })
  }

  // A failed brief attach is logged, not a 500: a redelivery would only redo
  // finished work. The lead stamp keeps follow-ups off a buyer who has paid.
  await markLead('bought', email, db)
  await markSpineLead('bought', { email }, db)

  const brief = briefId(session)
  let carried = brief ? 'stuck' : null
  if (brief && data?.project_id) {
    const attached = await db.rpc('project_brief_attach', {
      p_project: data.project_id,
      p_brief: brief,
    })
    if (attached.error || attached.data?.error) {
      console.error(
        'stripe-webhook: the brief was not attached',
        attached.error?.message || attached.data?.error
      )
    } else {
      carried = 'attached'
    }
  }

  // A repeat tells again in case the first delivery died before it did; Resend, Meta and Google
  // each drop a sale they already hold.
  // Awaited because a returned serverless function may be frozen mid-fetch.
  const age = Date.now() / 1000 - Number(event.created)
  if (!data?.repeat || age < ANNOUNCE_AGAIN_SECONDS) {
    const purchase = purchaseOf(session, args, {
      project: data?.project_id || null,
      brief: carried,
    })
    await announce(purchase, session)
    await report(session, email, paidAt(event))
  }

  // Runs on every delivery: a 500 here brings Stripe back to finish it, and
  // the repeat path sends nothing twice.
  const settled = await settleProposal(db, session, STRIPE_SECRET)
  if (settled.error) {
    console.error('stripe-webhook: the proposal was not settled: %s', settled.error)
    return response.status(500).json({ error: 'The proposal was not settled.' })
  }
  // Nothing else tells the studio, so a notice that failed is worth another delivery.
  if (settled.twice && !(await warnPaidTwice(settled.twice))) {
    return response.status(500).json({ error: 'The double payment was not reported.' })
  }

  return response.status(200).json({ ok: true, repeat: Boolean(data?.repeat) })
}
