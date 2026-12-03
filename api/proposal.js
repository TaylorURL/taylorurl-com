/**
 * Public read and pay endpoint behind a proposal's QR code; the key is the only access.
 * It never takes a price: every figure comes from the stored profile, and unknown add-on names are refused.
 */
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import { connect } from '../lib/services/db/DBClientService.js'
import { dayIn } from '../lib/utils/time/ZoneUtility.js'
import { ensureProducts } from '../lib/services/stripe/StripeCatalogueService.js'
import { claimReturnUrl, mintClaim } from '../lib/utils/stripe/ClaimUtility.js'
import { form, openSession } from '../lib/services/stripe/StripeSessionService.js'
import {
  PROPOSAL_KEY,
  checkoutPlan,
  linesOf,
  picked,
  totals,
} from '../src/utils/checkout/ProposalUtility.js'

const SECRET_KEY = process.env.STRIPE_SECRET_KEY || ''
const SITE_URL = process.env.SITE_URL || 'https://www.taylorurl.com'

// A real visitor needs only a few tries; more than this looks like someone guessing keys.
const readWindow = callerWindow({ limit: 60, windowMs: 10 * 60 * 1000 })
const payWindow = callerWindow({ limit: 12, windowMs: 10 * 60 * 1000 })

// Stripe caps each metadata value at 500 characters; refuse first so the visitor gets a usable message.
const METADATA_LIMIT = 500

// No brackets around the area code: `faultMessage` reads a bracketed three-digit number as a status code.
const CALL = 'Call 936-391-1956.'

async function profileFor(db, key) {
  const { data, error } = await db
    .from('proposals')
    .select('id, client, items, addons, good_until, status')
    .eq('key', key)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

/** Returns the recurring lines the checkout cannot carry, as JSON for the webhook, or ''. Kept small for the 500-character metadata limit. */
export function laterOf(plan) {
  return plan.later.length
    ? JSON.stringify(
        plan.later.map(line => ({ name: line.name, cents: line.cents, per: line.per }))
      )
    : ''
}

/** Returns 'paid', 'expired' or 'open'. */
export function stateOf(profile, today = dayIn()) {
  if (profile.status === 'paid') return 'paid'
  if (profile.good_until < today) return 'expired'
  return 'open'
}

/**
 * Builds the Stripe checkout form. Recurring lines on a longer interval go into metadata for the
 * webhook to subscribe after payment; their first period is charged here as a one-time line.
 * @param {object} order
 * @returns {URLSearchParams}
 */
export function proposalFields({ profile, key, plan, products, chosen, claim }) {
  const fields = {
    mode: plan.mode,
    billing_address_collection: 'required',
    'automatic_tax[enabled]': 'true',
    'payment_method_types[0]': 'card',
    'payment_method_types[1]': 'link',
    'metadata[business_name]': profile.client,
    'metadata[proposal]': profile.id,
    'metadata[claim]': claim.hash,
    'metadata[build_cents]': plan.now
      .filter(({ line }) => line.per === 'once')
      .reduce((sum, { line }) => sum + line.cents, 0),
    'metadata[monthly_cents]': plan.now
      .filter(({ line }) => line.per === 'month')
      .reduce((sum, { line }) => sum + line.cents, 0),
    'metadata[addons]': chosen.map(line => line.name).join(' | '),
    'metadata[later]': laterOf(plan),
    success_url: claimReturnUrl(SITE_URL, claim.token),
    cancel_url: `${SITE_URL}/pay?p=${key}`,
  }

  plan.now.forEach(({ line, recurring }, at) => {
    const prefix = `line_items[${at}]`
    fields[`${prefix}[quantity]`] = 1
    fields[`${prefix}[price_data][currency]`] = 'usd'
    fields[`${prefix}[price_data][unit_amount]`] = line.cents
    fields[`${prefix}[price_data][product]`] = products.get(line.name)
    if (recurring) {
      fields[`${prefix}[price_data][recurring][interval]`] = recurring.interval
      fields[`${prefix}[price_data][recurring][interval_count]`] = recurring.count
    }
  })

  if (plan.mode === 'subscription') {
    fields['subscription_data[description]'] = `TaylorURL services for ${profile.client}`
    fields['subscription_data[metadata][business_name]'] = profile.client
    fields['subscription_data[metadata][proposal]'] = profile.id
  } else {
    // Payment checkouts skip creating a customer unless asked, and the webhook needs one.
    fields.customer_creation = 'always'
    fields['payment_intent_data[description]'] = `TaylorURL services for ${profile.client}`
  }

  return form(fields)
}

function sheetOf(profile, items, addons) {
  return {
    client: profile.client,
    items,
    addons,
    goodUntil: profile.good_until,
    state: stateOf(profile),
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    return response.status(405).json({ error: 'Method not allowed.' })
  }
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Robots-Tag', 'noindex')

  const reading = request.method === 'GET'
  const limiter = reading ? readWindow : payWindow
  if (!limiter.allows(callerAddress(request))) {
    return response
      .status(429)
      .json({ error: `Too many tries just now. Wait a few minutes, or ${CALL.toLowerCase()}` })
  }

  const payload = reading ? request.query || {} : request.body || {}
  const key = typeof payload.p === 'string' ? payload.p.trim() : ''
  if (!PROPOSAL_KEY.test(key)) {
    return response.status(404).json({ error: `This link doesn’t match a proposal. ${CALL}` })
  }

  const connected = connect()
  if (!connected)
    return response.status(503).json({ error: `This page isn’t available right now. ${CALL}` })

  let profile
  try {
    profile = await profileFor(connected.db, key)
  } catch (cause) {
    console.error('proposal: the profile could not be read: %s', cause.message)
    return response.status(503).json({ error: `This page isn’t available right now. ${CALL}` })
  }
  if (!profile) {
    return response.status(404).json({ error: `This link doesn’t match a proposal. ${CALL}` })
  }

  const items = linesOf(profile.items)
  const addons = linesOf(profile.addons)
  if (!items || !addons) {
    console.error('proposal: profile %s holds a line that will not read', profile.id)
    return response.status(500).json({ error: `This proposal can’t be shown right now. ${CALL}` })
  }

  if (reading) return response.status(200).json(sheetOf(profile, items, addons))

  const state = stateOf(profile)
  if (state === 'paid') {
    return response.status(409).json({ error: `This proposal has already been paid. ${CALL}` })
  }
  if (state === 'expired') {
    return response.status(409).json({ error: `These prices have run out. ${CALL}` })
  }

  const chosen = picked(addons, payload.addons)
  if (chosen.error) return response.status(400).json({ error: chosen.error })

  const plan = checkoutPlan([...items, ...chosen.lines])
  if (!plan.now.length) {
    return response
      .status(400)
      .json({ error: `Nothing on this proposal is charged up front. ${CALL}` })
  }
  const names = chosen.lines.map(line => line.name).join(' | ')
  if (names.length > METADATA_LIMIT || laterOf(plan).length > METADATA_LIMIT) {
    return response
      .status(400)
      .json({ error: `That is too many add-ons for one checkout. ${CALL}` })
  }

  if (!SECRET_KEY) {
    console.error('proposal: STRIPE_SECRET_KEY unset')
    return response.status(503).json({ error: `Checkout isn’t available right now. ${CALL}` })
  }

  try {
    const products = await ensureProducts(
      plan.now.map(({ line }) => line.name),
      SECRET_KEY
    )
    const fields = proposalFields({
      profile,
      key,
      plan,
      products,
      chosen: chosen.lines,
      claim: mintClaim(),
    })
    const { answer: created, session } = await openSession(fields, SECRET_KEY)
    if (!created.ok || !session?.url) {
      console.error(
        'proposal: Stripe refused the checkout: %s',
        session?.error?.message || created.status
      )
      return response.status(502).json({ error: `Checkout couldn’t be opened. ${CALL}` })
    }
    return response
      .status(200)
      .json({ url: session.url, today: totals(plan.now.map(({ line }) => line)).today })
  } catch (cause) {
    console.error('proposal: Stripe could not be reached: %s', cause?.message)
    return response.status(502).json({ error: `Checkout couldn’t be opened. ${CALL}` })
  }
}
