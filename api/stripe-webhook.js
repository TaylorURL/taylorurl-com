/**
 * Turns a completed Stripe payment into a project and the buyer's account.
 * The signature check is the only security. Stripe redelivers until it gets a
 * 2xx, so the database refuses duplicates by session.
 */

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { rawBody } from '../lib/utils/http/BodyUtility.js'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { UUID_PATTERN } from '../lib/utils/db/FieldUtility.js'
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
import { SITE } from '../lib/constants/site/CurrentSiteConstants.js'
import { timedFetch } from '../lib/services/http/TimedFetchService.js'

// Raw bytes: the signature covers what was sent, not the parsed object.
export const config = { api: { bodyParser: false } }

const SIGNING_SECRET = process.env.STRIPE_WEBHOOK_SECRET || ''
const STRIPE_SECRET = process.env.STRIPE_SECRET_KEY || ''
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const RESEND_API_KEY = process.env.RESEND_API_KEY || ''
const SITE_URL = process.env.SITE_URL || 'https://www.taylorurl.com'

// Either platform with an incomplete set of values is skipped. Google wants
// account numbers without dashes; a dash names an account that does not exist.
const META_CAPI_TOKEN = process.env.META_CAPI_ACCESS_TOKEN || ''
const ADS_DEVELOPER_TOKEN = process.env.GOOGLE_ADS_DEVELOPER_TOKEN || ''
const ADS_CUSTOMER_ID = (process.env.GOOGLE_ADS_CUSTOMER_ID || '').replace(/-/g, '')
const ADS_LOGIN_CUSTOMER_ID = (process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || '').replace(/-/g, '')
const ADS_PURCHASE_ACTION = process.env.GOOGLE_ADS_PURCHASE_ACTION_ID || ''
const ADS_CLIENT_ID = process.env.GOOGLE_ADS_CLIENT_ID || ''
const ADS_CLIENT_SECRET = process.env.GOOGLE_ADS_CLIENT_SECRET || ''
const ADS_REFRESH_TOKEN = process.env.GOOGLE_ADS_REFRESH_TOKEN || ''

// Pinned: Google refuses retired versions (about a year after release). A
// wrong path 404s, which looks like a refused sale.
const ADS_API_VERSION = 'v25'

const META_EVENTS = `https://graph.facebook.com/v21.0/${SITE.metaPixelId}/events`
const ADS_UPLOAD = `https://googleads.googleapis.com/${ADS_API_VERSION}/customers/${ADS_CUSTOMER_ID}:uploadClickConversions`
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token'

// A conversion may name exactly one of these.
const GOOGLE_CLICK_FIELDS = ['gclid', 'gbraid', 'wbraid']

// Short timeout: a slow ad platform must not delay the answer Stripe waits on.
const REPORT_TIMEOUT_MS = 8000

// A wider window only widens the replay window.
const TOLERANCE_SECONDS = 300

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
 * Whether this site opened the session. Client sites' destination charges hit
 * this webhook too, so a session without the claim key, or paying out to
 * another account, is not a build.
 *
 * @param {object} session The session Stripe sent.
 * @returns {boolean}
 */
export function mintedHere(session) {
  if (session?.transfer_data?.destination || session?.on_behalf_of) return false
  return CLAIM_SHAPE.test(String(session?.metadata?.claim || ''))
}

/** Stripe may send an expanded object or a bare id. */
function idOf(object) {
  return typeof object === 'string' ? object : object?.id || null
}

/** Returned to Stripe and back, so the shape is checked before it reaches the database. */
function briefId(session) {
  const held = session?.metadata?.brief_id
  return typeof held === 'string' && UUID_PATTERN.test(held.trim()) ? held.trim() : null
}

/**
 * A quoted figure the checkout wrote on the session. A subscription total
 * mixes build and first month, so it cannot be split afterward.
 *
 * @param {object} session
 * @param {string} key Which metadata figure: the build, or the monthly.
 * @returns {number|null} Cents, or null to fall back to the published floor.
 */
function quoted(session, key) {
  const written = session?.metadata?.[key]
  if (written === undefined || written === null || written === '') return null
  const cents = Number(written)
  if (!Number.isInteger(cents) || cents < 0) return null
  return cents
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
 * Sends the purchase notice. Logs instead of throwing: a 500 would bring a
 * redelivery that takes the repeat path and never sends it. No mail key, no send.
 *
 * @param {object} purchase The purchase, as `purchaseOf` reads one.
 */
async function announce(purchase) {
  if (!RESEND_API_KEY) return

  try {
    await sendNotice(purchaseNotice(purchase), RESEND_API_KEY)
  } catch (cause) {
    console.error('stripe-webhook: the purchase notice did not send: %s', cause.message)
  }
}

function stamped(session, key) {
  const value = session?.metadata?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

/** Meta takes only a digest; lowercase and trim first or the digest matches no one. */
function hashedEmail(email) {
  return createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex')
}

/** `yyyy-mm-dd hh:mm:ss+hh:mm` in UTC; without the offset Google reads the account's timezone. */
function adsDateTime(at) {
  return `${new Date(at * 1000).toISOString().slice(0, 19).replace('T', ' ')}+00:00`
}

function currencyOf(session) {
  return String(session?.currency || 'usd').toUpperCase()
}

/**
 * The Google click id and its field, or null. Google ignores a conversion
 * with no click, so none is sent.
 *
 * @param {object} session
 * @returns {{field: string, value: string}|null}
 */
function googleClick(session) {
  for (const field of GOOGLE_CLICK_FIELDS) {
    const value = stamped(session, field)
    if (value) return { field, value }
  }
  return null
}

/**
 * The sale for Meta's Conversions API. `event_id` is the session so Meta drops
 * redeliveries. Meta's rule: hash the email, send `_fbp`/`_fbc` unhashed.
 *
 * @param {object} session
 * @param {string} email
 * @param {number} cents What the card was charged.
 * @param {number} at Unix seconds the payment landed.
 */
function metaPurchase(session, email, cents, at) {
  const person = { em: [hashedEmail(email)] }
  const browser = stamped(session, 'fbp')
  const click = stamped(session, 'fbc')
  if (browser) person.fbp = browser
  if (click) person.fbc = click

  return {
    data: [
      {
        event_name: 'Purchase',
        event_time: at,
        event_id: typeof session?.id === 'string' ? session.id : '',
        action_source: 'website',
        user_data: person,
        custom_data: { currency: currencyOf(session), value: cents / 100 },
      },
    ],
  }
}

/**
 * The sale for Google's click upload. One id field only, or Google refuses it.
 * `orderId` is the session so redeliveries do not duplicate.
 *
 * @param {object} session
 * @param {{field: string, value: string}} click
 * @param {number} cents What the card was charged.
 * @param {number} at Unix seconds the payment landed.
 */
function adsPurchase(session, click, cents, at) {
  const conversion = {
    conversionAction: `customers/${ADS_CUSTOMER_ID}/conversionActions/${ADS_PURCHASE_ACTION}`,
    conversionDateTime: adsDateTime(at),
    conversionValue: cents / 100,
    currencyCode: currencyOf(session),
    [click.field]: click.value,
  }
  if (typeof session?.id === 'string') conversion.orderId = session.id
  return { conversions: [conversion], partialFailure: true }
}

/** Reports the sale to Meta. Skipped without a token or on a site with no pixel of its own. */
async function tellMeta(session, email, cents, at) {
  if (!META_CAPI_TOKEN || !SITE.metaPixelId) return

  const answered = await timedFetch(
    META_EVENTS,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...metaPurchase(session, email, cents, at),
        access_token: META_CAPI_TOKEN,
      }),
    },
    REPORT_TIMEOUT_MS
  )
  if (!answered.ok) {
    // The refusal quotes the request, token included, so only the reason is logged.
    const said = await answered.text().catch(() => '')
    const detail = said.replaceAll(META_CAPI_TOKEN, '[redacted]').slice(0, 300)
    throw new Error(`meta returned ${answered.status} ${detail}`.trim())
  }
}

/** Minted per report: an instance lives for one request, so a cached token helps nothing. */
async function adsAccessToken() {
  const answered = await timedFetch(
    GOOGLE_TOKEN,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: ADS_CLIENT_ID,
        client_secret: ADS_CLIENT_SECRET,
        refresh_token: ADS_REFRESH_TOKEN,
        grant_type: 'refresh_token',
      }),
    },
    REPORT_TIMEOUT_MS
  )
  const minted = await answered.json().catch(() => null)
  if (!answered.ok || !minted?.access_token) {
    // The refusal quotes the client secret and refresh token, so only the reason is logged.
    throw new Error(`google refused the refresh token (${answered.status})`)
  }
  return minted.access_token
}

/** Reports the sale to Google Ads. Needs all six values before minting a token. */
async function tellGoogle(session, cents, at) {
  const wired =
    ADS_DEVELOPER_TOKEN &&
    ADS_CUSTOMER_ID &&
    ADS_PURCHASE_ACTION &&
    ADS_CLIENT_ID &&
    ADS_CLIENT_SECRET &&
    ADS_REFRESH_TOKEN
  if (!wired || !SITE.adsId) return

  const click = googleClick(session)
  if (!click) return

  const headers = {
    Authorization: `Bearer ${await adsAccessToken()}`,
    'developer-token': ADS_DEVELOPER_TOKEN,
    'Content-Type': 'application/json',
  }
  // Only when reached through a manager account; without it Google answers as if
  // the account does not exist.
  if (ADS_LOGIN_CUSTOMER_ID) headers['login-customer-id'] = ADS_LOGIN_CUSTOMER_ID

  const answered = await timedFetch(
    ADS_UPLOAD,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(adsPurchase(session, click, cents, at)),
    },
    REPORT_TIMEOUT_MS
  )
  const said = await answered.json().catch(() => null)
  if (!answered.ok) {
    throw new Error(`google ads returned ${answered.status} ${said?.error?.message || ''}`.trim())
  }
  // Google returns refused conversions inside a 200.
  if (said?.partialFailureError?.message) {
    throw new Error(`google ads refused it: ${said.partialFailureError.message}`)
  }
}

/** Stripe's event time, not now: a late report can fall outside the click's credit window. */
function paidAt(event) {
  return Number.isInteger(event?.created) ? event.created : Math.floor(Date.now() / 1000)
}

/**
 * Reports the sale to both ad accounts. Never fails the delivery, since a 500
 * would only reopen the project. Skipped when Stripe named no total.
 *
 * @param {object} session The session Stripe sent.
 * @param {string} email The address the receipt went to.
 * @param {number} at Unix seconds the payment landed.
 */
async function report(session, email, at) {
  if (!Number.isInteger(session?.amount_total)) {
    console.error('stripe-webhook: a paid session carried no total, so the sale was not reported')
    return
  }

  const [meta, google] = await Promise.allSettled([
    tellMeta(session, email, session.amount_total, at),
    tellGoogle(session, session.amount_total, at),
  ])
  if (meta.status === 'rejected') {
    console.error('stripe-webhook: the pixel was not told about the sale: %s', meta.reason?.message)
  }
  if (google.status === 'rejected') {
    console.error(
      'stripe-webhook: the ad account was not told about the sale: %s',
      google.reason?.message
    )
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

  // First delivery only, so the notice and ad uploads are not repeated.
  // Awaited because a returned serverless function may be frozen mid-fetch.
  if (!data?.repeat) {
    await announce(purchaseOf(session, args, { project: data?.project_id || null, brief: carried }))
    await report(session, email, paidAt(event))
  }

  // Runs on every delivery: a 500 here brings Stripe back to finish it, and
  // the repeat path sends nothing twice.
  const settled = await settleProposal(db, session, STRIPE_SECRET)
  if (settled.error) {
    console.error('stripe-webhook: the proposal was not settled: %s', settled.error)
    return response.status(500).json({ error: 'The proposal was not settled.' })
  }

  return response.status(200).json({ ok: true, repeat: Boolean(data?.repeat) })
}
