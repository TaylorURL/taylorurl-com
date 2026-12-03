// The router drops the query string on the first page change, so campaign tags
// are saved to localStorage to still count days later. The newest tagged visit wins.

import { browserStore } from '../../utils/storage/StorageUtility.js'

const KEY = 'tu_campaign'

// Past this, the arrival and the inquiry are treated as unrelated visits.
export const LOOKBACK_MS = 90 * 24 * 60 * 60 * 1000

// Same spelling in the URL and the database.
export const CAMPAIGN_FIELDS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
]

// Ad click identifiers: the only way a server-side sale is credited back to its ad.
// Which one a click carries is the platform's choice, so all four are kept.
const CLICK_FIELDS = ['gclid', 'gbraid', 'wbraid', 'fbclid']

const HELD_FIELDS = [...CAMPAIGN_FIELDS, ...CLICK_FIELDS]

// Values reach a database column and logs, and their length is visitor-controlled.
const LIMIT = 200

function tag(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, LIMIT)
}

// A source or a click identifier is required: a medium with no source would
// displace a real held campaign, while ad clicks often carry only an identifier.
function credited(found) {
  return Boolean(found.utm_source) || CLICK_FIELDS.some(field => found[field])
}

/**
 * The campaign an address carries, or null where it carries none.
 *
 * @param {string} search A query string, with or without its leading `?`.
 * @returns {object|null}
 */
export function campaignIn(search) {
  let params
  try {
    params = new URLSearchParams(search || '')
  } catch {
    return null
  }
  const found = {}
  for (const field of HELD_FIELDS) found[field] = tag(params.get(field))
  return credited(found) ? found : null
}

/**
 * Saves the campaign from a query string. An untagged address keeps what is
 * held, since most pages of a visit are untagged.
 *
 * @param {string} search The entry address's query string.
 * @param {{now?: number, store?: object}} [where]
 * @returns {object|null} What was written, or null where nothing was.
 */
export function rememberCampaign(
  search,
  { now = Date.now(), store = browserStore('localStorage') } = {}
) {
  const found = campaignIn(search)
  if (!found || !store) return null
  try {
    store.setItem(KEY, JSON.stringify({ ...found, at: now }))
  } catch {
    // A full or blocked store only loses attribution; the page carries on.
    return null
  }
  return found
}

/**
 * The campaign held for this browser, where one is still worth crediting.
 *
 * @param {{now?: number, store?: object}} [where]
 * @returns {object|null}
 */
export function campaignHeld({ now = Date.now(), store = browserStore('localStorage') } = {}) {
  if (!store) return null
  let held
  try {
    held = JSON.parse(store.getItem(KEY) || 'null')
  } catch {
    return null
  }
  if (!held || typeof held !== 'object') return null
  if (!Number.isFinite(held.at) || now - held.at > LOOKBACK_MS || held.at > now) return null

  const found = {}
  for (const field of HELD_FIELDS) found[field] = tag(held[field])
  return credited(found) ? found : null
}

/**
 * The off-site referrer of the document, or '' when there is none or it is
 * this site (one page pointing at the next says nothing about the arrival).
 */
export function referrerNow() {
  try {
    if (typeof document === 'undefined' || !document.referrer) return ''
    const from = new URL(document.referrer)
    if (typeof location !== 'undefined' && from.host === location.host) return ''
    return from.href
  } catch {
    return ''
  }
}
