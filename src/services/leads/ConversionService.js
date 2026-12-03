// Reports a sent inquiry to Google Analytics, Google Ads and the Meta Pixel.
// Fires on the endpoint's answer, not on submit, so a refused form is not counted.
// Held campaign tags go with Google's event because by the time a form is sent
// the visitor is on an untagged page.

import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { campaignHeld } from './CampaignService.js'

// One of Google's recommended events, so it can be a key event with no custom setup.
export const LEAD_EVENT = 'generate_lead'

// Separate from the lead event: a tap is a reach for the phone, not a delivered message.
export const CALL_EVENT = 'phone_call_click'

// Ads reads `send_to` for the action; this name is the fixed word Google's snippets use.
export const ADS_EVENT = 'conversion'

// A Meta standard event, so campaigns can optimise for it with no custom conversion.
export const PIXEL_LEAD_EVENT = 'Lead'

export const PIXEL_CALL_EVENT = 'Contact'

// sessionStorage, so a return in the same visit is not a second lead but a
// return next week counts again.
const REPORTED_KEY = 'taylorurl:leads-reported'

// Fallback when sessionStorage throws (Safari with cookies blocked): a double
// count is better than a page that breaks.
const reportedHere = new Set()

function sessionStore() {
  try {
    const store = globalThis.sessionStorage
    store.getItem(REPORTED_KEY)
    return store
  } catch {
    return null
  }
}

/**
 * Claims the lead for this form and address, so only the first call in a visit
 * reports it. Keyed by form too: two different forms are two conversions.
 *
 * @param {string} form Which form is asking: `contact`, `start` or `tools`.
 * @param {string} email The address it holds.
 * @param {{store?: Storage|null, here?: Set<string>}} [where]
 * @returns {boolean} Whether this call is the one that should report.
 */
export function claimLead(form, email, { store = sessionStore(), here = reportedHere } = {}) {
  const address = String(email || '')
    .trim()
    .toLowerCase()
  if (!address) return false
  const key = `${form}:${address}`

  if (here.has(key)) return false
  if (!store) {
    here.add(key)
    return true
  }

  try {
    const held = JSON.parse(store.getItem(REPORTED_KEY) || '[]')
    const claimed = Array.isArray(held) ? held : []
    if (claimed.includes(key)) return false
    store.setItem(REPORTED_KEY, JSON.stringify([...claimed, key]))
    return true
  } catch {
    // Private windows can allow the read but refuse the write.
    here.add(key)
    return true
  }
}

function campaignParams(held) {
  return {
    campaign_source: held?.utm_source || '',
    campaign_medium: held?.utm_medium || '',
    campaign_name: held?.utm_campaign || '',
    campaign_term: held?.utm_term || '',
    campaign_content: held?.utm_content || '',
  }
}

function leadEventParams(form, held) {
  return { form, ...campaignParams(held) }
}

function callEventParams(where, held) {
  return { where, ...campaignParams(held) }
}

/**
 * The Ads action for a form's conversion; all forms share one. Null on a site
 * with no ad account, so one site's forms never report to another's account.
 *
 * @param {string} form
 * @param {object} [site]
 */
export function adsSendTo(form, site = SITE) {
  return site.adsLeadSendTo || null
}

/**
 * The number in E.164 form, or null. Anything that is not a US number is
 * refused rather than guessed, since a wrong number fails silently.
 *
 * @param {string} value
 * @returns {string|null}
 */
export function e164(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  return null
}

/**
 * User data for Ads enhanced conversions, or null with no email. Sent unhashed
 * because Google's tag hashes it; hashing here would be async and could lose
 * the report on page unload. Only fields the forms collect are sent.
 *
 * @param {{name?: string, email?: string, phone?: string}} person
 * @returns {object|null}
 */
export function identityOf(person) {
  if (!person?.email) return null
  const identity = { email: String(person.email).trim().toLowerCase() }

  const phone = e164(person.phone)
  if (phone) identity.phone_number = phone

  const parts = String(person.name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length > 1) {
    identity.address = { first_name: parts[0], last_name: parts[parts.length - 1] }
  }

  return identity
}

/**
 * Reports one delivered inquiry. `gtag` and `fbq` may be missing (build-time
 * render, blocked snippet); a missing one just skips that side.
 *
 * @param {string} form Which form was sent: `contact`, `start` or `tools`.
 * @param {{held?: object|null, person?: object|null, tag?: Function|null,
 *   pixel?: Function|null, site?: object}} [where]
 * @returns {object|null} What Google was told, or null when neither tag was there.
 */
export function recordLead(
  form,
  {
    held = campaignHeld(),
    person = null,
    tag = globalThis.gtag,
    pixel = globalThis.fbq,
    site = SITE,
  } = {}
) {
  const toGoogle = typeof tag === 'function'
  const toMeta = typeof pixel === 'function'
  if (!toGoogle && !toMeta) return null
  const params = leadEventParams(form, held)
  if (toGoogle) {
    tag('event', LEAD_EVENT, params)
    const sendTo = adsSendTo(form, site)
    if (sendTo) {
      const identity = identityOf(person)
      if (identity) tag('set', 'user_data', identity)
      tag('event', ADS_EVENT, { send_to: sendTo })
    }
  }
  if (toMeta) pixel('track', PIXEL_LEAD_EVENT, { content_name: form })
  return params
}

/**
 * Reports one tap on the phone number, with the held campaign.
 *
 * @param {string} where Which number was tapped: `nav`, `footer`, `contact` or `chat`.
 * @param {{held?: object|null, tag?: Function|null, pixel?: Function|null,
 *   site?: object}} [into]
 * @returns {boolean} Whether either tag was there to be told.
 */
export function recordCall(
  where,
  { held = campaignHeld(), tag = globalThis.gtag, pixel = globalThis.fbq, site = SITE } = {}
) {
  const toGoogle = typeof tag === 'function'
  const toMeta = typeof pixel === 'function'
  if (!toGoogle && !toMeta) return false
  if (toGoogle) {
    tag('event', CALL_EVENT, callEventParams(where, held))
    if (site.adsCallSendTo) tag('event', ADS_EVENT, { send_to: site.adsCallSendTo })
  }
  if (toMeta) pixel('track', PIXEL_CALL_EVENT, { content_name: where })
  return true
}

/**
 * Reports a client-side page change to the pixel, which only counts the first
 * page load. Google counts history changes itself.
 *
 * @param {{pixel?: Function|null}} [where]
 * @returns {boolean} Whether the pixel was there to be told.
 */
export function recordPageView({ pixel = globalThis.fbq } = {}) {
  if (typeof pixel !== 'function') return false
  pixel('track', 'PageView')
  return true
}
