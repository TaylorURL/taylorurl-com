// Opens a Stripe checkout for a quoted job, admin only: the one endpoint that takes a price from its caller.
// Prices may only go up from the floor in PricingConstants. Stripe caps a session at 24 hours.

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import {
  BUILD_PRICE_CENTS,
  MONTHLY_PRICE_CENTS,
} from '../src/constants/checkout/PricingConstants.js'
import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { field } from '../lib/utils/db/FieldUtility.js'
import { usableEmail } from '../lib/services/leads/LeadRecordService.js'
import { claimReturnUrl, mintClaim } from '../lib/utils/stripe/ClaimUtility.js'
import { form, openSession } from '../lib/services/stripe/StripeSessionService.js'

const SECRET_KEY = process.env.STRIPE_SECRET_KEY || ''
const SITE_URL = process.env.SITE_URL || 'https://www.taylorurl.com'

// From the environment because product ids differ between live and sandbox.
const BUILD_PRODUCT = process.env.STRIPE_PRODUCT_BUILD || ''
const CARE_PRODUCT = process.env.STRIPE_PRODUCT_CARE || ''

/** Seconds. Stripe's 24-hour cap is on its clock, so 5 minutes are held back for clock drift. */
const LINK_SECONDS = 24 * 60 * 60 - 300

/** Guards against an extra zero typed by mistake, not a pricing policy. */
const BUILD_CEILING_CENTS = 5000000
const MONTHLY_CEILING_CENTS = 500000

/**
 * One quoted figure: absent gives the floor; otherwise whole cents, at or above floor and at or below ceiling.
 * @param {unknown} value
 * @param {{floor: number, ceiling: number, what: string}} bounds
 * @returns {{cents: number, quoted: boolean}|{error: string}}
 */
export function quotedCents(value, { floor, ceiling, what }) {
  if (value === undefined || value === null || value === '') return { cents: floor, quoted: false }
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return { error: `The ${what} has to be a whole number of cents.` }
  }
  if (value < floor) {
    return { error: `The ${what} cannot go below the ${floor / 100} dollar floor.` }
  }
  if (value > ceiling) {
    return { error: `The ${what} is past the ${ceiling / 100} dollar ceiling. Check the zeros.` }
  }
  return { cents: value, quoted: true }
}

/**
 * The Stripe session body. Figures also go in metadata because Stripe merges build and first month
 * into one total. Mints a fresh claim key per call.
 * @param {object} quote
 * @returns {URLSearchParams}
 */
export function linkFields({
  email,
  business,
  website,
  buildCents,
  monthlyCents,
  quotedBy,
  quotedAt,
  expiresAt,
}) {
  const quoted = buildCents !== BUILD_PRICE_CENTS || monthlyCents !== MONTHLY_PRICE_CENTS
  const claim = mintClaim()
  return form({
    mode: 'subscription',
    customer_email: email,
    billing_address_collection: 'required',
    'automatic_tax[enabled]': 'true',
    'payment_method_types[0]': 'card',
    'payment_method_types[1]': 'link',
    'line_items[0][quantity]': 1,
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': buildCents,
    'line_items[0][price_data][product]': BUILD_PRODUCT,
    'line_items[1][quantity]': 1,
    'line_items[1][price_data][currency]': 'usd',
    'line_items[1][price_data][unit_amount]': monthlyCents,
    'line_items[1][price_data][recurring][interval]': 'month',
    'line_items[1][price_data][product]': CARE_PRODUCT,
    'subscription_data[description]': business ? `Website care for ${business}` : 'Website care',
    'subscription_data[metadata][business_name]': business,
    'subscription_data[metadata][website]': website,
    'subscription_data[metadata][build_cents]': buildCents,
    'subscription_data[metadata][monthly_cents]': monthlyCents,
    // Written only for a quote, so an ordinary sale carries no quote note.
    'subscription_data[metadata][quoted_by]': quoted ? quotedBy : '',
    'subscription_data[metadata][quoted_at]': quoted ? quotedAt : '',
    'metadata[business_name]': business,
    'metadata[website]': website,
    'metadata[build_cents]': buildCents,
    'metadata[monthly_cents]': monthlyCents,
    'metadata[quoted_by]': quoted ? quotedBy : '',
    'metadata[quoted_at]': quoted ? quotedAt : '',
    'metadata[claim]': claim.hash,
    expires_at: expiresAt,
    success_url: claimReturnUrl(SITE_URL, claim.token),
    cancel_url: `${SITE_URL}/contact`,
  })
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: 'Method not allowed.' })
  }

  const missing = [
    !SECRET_KEY && 'STRIPE_SECRET_KEY',
    !BUILD_PRODUCT && 'STRIPE_PRODUCT_BUILD',
    !CARE_PRODUCT && 'STRIPE_PRODUCT_CARE',
  ].filter(Boolean)
  if (missing.length) {
    console.error(`checkout-link: not configured, ${missing.join(', ')} unset`)
    return response.status(503).json({ error: 'Checkout is not available right now.' })
  }

  const connected = connect()
  if (!connected) return response.status(503).json({ error: 'Not available right now.' })

  const caller = await authorizeAdmin(connected, request.headers?.authorization)
  if (caller.error) return response.status(caller.status).json({ error: caller.error })

  const payload = request.body || {}
  const email = usableEmail(payload.email)
  if (!email) return response.status(400).json({ error: 'A working email address is needed.' })

  const build = quotedCents(payload.build_cents, {
    floor: BUILD_PRICE_CENTS,
    ceiling: BUILD_CEILING_CENTS,
    what: 'build',
  })
  if (build.error) return response.status(400).json({ error: build.error })

  const monthly = quotedCents(payload.monthly_cents, {
    floor: MONTHLY_PRICE_CENTS,
    ceiling: MONTHLY_CEILING_CENTS,
    what: 'monthly',
  })
  if (monthly.error) return response.status(400).json({ error: monthly.error })

  // Preview returns the exact figures this would charge, without touching Stripe.
  if (payload.preview === true) {
    return response.status(200).json({
      preview: true,
      build_cents: build.cents,
      monthly_cents: monthly.cents,
      build_quoted: build.quoted,
      monthly_quoted: monthly.quoted,
      expires_in_seconds: LINK_SECONDS,
    })
  }

  const expiresAt = Math.floor(Date.now() / 1000) + LINK_SECONDS
  const fields = linkFields({
    email,
    business: field(payload.business_name, 120),
    website: field(payload.website, 200),
    buildCents: build.cents,
    monthlyCents: monthly.cents,
    quotedBy: caller.email || '',
    quotedAt: new Date().toISOString(),
    expiresAt,
  })

  try {
    const { answer: created, session } = await openSession(fields, SECRET_KEY)
    if (!created.ok || !session.url) {
      // Stripe's message names the refused field; the caller is an admin who can act on it.
      const said = session?.error?.message || `Stripe answered ${created.status}.`
      console.error('checkout-link: Stripe refused the request', said)
      return response.status(502).json({ error: said })
    }

    return response.status(200).json({
      url: session.url,
      session_id: session.id,
      expires_at: session.expires_at ?? expiresAt,
      build_cents: build.cents,
      monthly_cents: monthly.cents,
      build_quoted: build.quoted,
      monthly_quoted: monthly.quoted,
      quoted: build.quoted || monthly.quoted,
    })
  } catch (error) {
    console.error(
      `checkout-link: ${error?.name === 'AbortError' ? 'Stripe timed out' : 'Stripe unreachable'}`
    )
    return response.status(502).json({ error: 'Stripe could not be reached.' })
  }
}
