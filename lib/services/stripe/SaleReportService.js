// Tells Meta and Google Ads about a paid checkout, since the browser is gone before payment.

import { createHash } from 'node:crypto'
import { SITE } from '../../constants/site/CurrentSiteConstants.js'
import { stamped } from '../../utils/stripe/SessionFieldUtility.js'
import { timedFetch } from '../http/TimedFetchService.js'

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
export function paidAt(event) {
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
export async function report(session, email, at) {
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
