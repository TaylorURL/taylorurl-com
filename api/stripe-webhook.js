/**
 * Where a completed payment becomes a project.
 *
 * This is the only door a project comes through. A buyer pays before they hold
 * an account, so nothing about the purchase can be recorded by the browser
 * that made it - the browser is gone by the time the money settles, and a
 * confirmation page that writes the row is a confirmation page that loses the
 * row whenever somebody closes the tab. Stripe tells this endpoint instead,
 * and keeps telling it until it answers.
 *
 * Which means the signature is the whole of the security here. Anyone can post
 * to this address; only Stripe can post to it with a body that matches the
 * signing secret, so an unsigned or stale request is refused before it is
 * read as anything.
 *
 * Answering twice for one payment is normal rather than exceptional - Stripe
 * retries until it gets a 2xx, and a retry after a slow write arrives while
 * the first is still running. The refusal to double up lives in the database,
 * keyed on the session, so two deliveries of one event produce one project.
 *
 * A session opens a subscription as well as taking the build, and the
 * subscription id is written on the project as it opens. It is the one thing
 * about the purchase still there in a year, and it is what a cancellation or
 * a failed monthly will name.
 */

import { createHmac, timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { UUID_PATTERN } from '../lib/db/fields.js'
import { BUILD_PRICE_CENTS } from '../src/app/data/pricing.js'

// The body is read as bytes rather than as an object, because a signature is
// over what was sent and not over what a parser made of it.
export const config = { api: { bodyParser: false } }

const SIGNING_SECRET = process.env.STRIPE_WEBHOOK_SECRET || ''
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

// How old a signed request may be. Stripe signs the moment it sends, so a
// wider window is a wider replay window and nothing else.
const TOLERANCE_SECONDS = 300

/** The raw bytes of the request, read straight off the stream. */
async function rawBody(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * Whether the signature Stripe sent matches the body that arrived.
 *
 * The header carries a timestamp and one or more signatures, because a secret
 * being rotated means both the old and the new one are live for a window and
 * either is a legitimate answer. Any one matching is a match.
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

/** The address the receipt went to, whichever field Stripe filled in. */
function buyerEmail(session) {
  return session?.customer_details?.email || session?.customer_email || null
}

/** A payment intent id, whether Stripe expanded the object or sent the id. */
function paymentIntentId(session) {
  const intent = session?.payment_intent
  return typeof intent === 'string' ? intent : intent?.id || null
}

/** A customer id, on the same terms. */
function customerId(session) {
  const customer = session?.customer
  return typeof customer === 'string' ? customer : customer?.id || null
}

/** The subscription the session opened, on the same terms. */
function subscriptionId(session) {
  const subscription = session?.subscription
  return typeof subscription === 'string' ? subscription : subscription?.id || null
}

/**
 * The brief this session was opened with, where it carries one.
 *
 * Checked for shape rather than taken on trust. The value reaches us back from
 * Stripe, and the only thing worth passing to a database function is a string
 * that could be the id it claims to be.
 */
export function briefId(session) {
  const held = session?.metadata?.brief_id
  return typeof held === 'string' && UUID_PATTERN.test(held.trim()) ? held.trim() : null
}

/**
 * What opening the project is told about the payment.
 *
 * The deposit is the build and nothing else. A subscription session's total is
 * the build plus the first month plus whatever tax applied, so the figure the
 * session was opened with is recorded rather than the figure it charged. A
 * payment session, which is what every project before the subscription came
 * through, carried the build alone, and its total is the deposit when Stripe
 * named one.
 *
 * The amount is passed only when it is known. The column behind it takes no
 * nulls, and a Postgres default applies to an argument that is absent rather
 * than to one that is present and empty, so a session without a total has to
 * leave the key off entirely rather than send nothing in it.
 */
export function openArgs(session, email) {
  const args = {
    p_email: email,
    p_business_name: session?.metadata?.business_name || null,
    p_customer: customerId(session),
    p_payment_intent: paymentIntentId(session),
    p_session: typeof session?.id === 'string' ? session.id : null,
    p_subscription: subscriptionId(session),
  }
  if (session?.mode === 'subscription') args.p_deposit_cents = BUILD_PRICE_CENTS
  else if (Number.isInteger(session?.amount_total)) args.p_deposit_cents = session.amount_total
  return args
}

export default async function handler(request, response) {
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

  // Everything else Stripe is configured to send is acknowledged and dropped.
  // A 2xx is what stops it retrying, and an event this endpoint has no opinion
  // about is not a failure.
  const opens = ['checkout.session.completed', 'checkout.session.async_payment_succeeded']
  if (!opens.includes(event?.type)) {
    return response.status(200).json({ ok: true, ignored: event?.type || 'unknown' })
  }

  const session = event?.data?.object || {}

  // A session can complete before the money has. Bank debits settle for hours,
  // and opening a project against one that later fails would put an unpaid
  // build in front of somebody.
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
  const { data, error } = await db.rpc('project_open', openArgs(session, email))

  if (error || data?.error) {
    // A 500 is what makes Stripe try again, which is the right answer to a
    // database that was briefly unreachable and the only answer that does not
    // silently lose a paid project.
    console.error('stripe-webhook: the project was not opened', error?.message || data?.error)
    return response.status(500).json({ error: 'The project was not opened.' })
  }

  // The brief is attached after the project exists rather than as an argument
  // to opening it, so the function that takes the money keeps the signature it
  // has. Attaching is its own idempotent write and a repeat delivery lands on
  // the same pair, so this runs on a retry as willingly as on the first call.
  //
  // A brief that fails to attach is not worth a 500. That would make Stripe
  // redeliver an event whose only remaining work is decoration, and every
  // redelivery re-runs the part that already succeeded.
  const brief = briefId(session)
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
    }
  }

  return response.status(200).json({ ok: true, repeat: Boolean(data?.repeat) })
}
