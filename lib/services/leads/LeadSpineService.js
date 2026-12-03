// One row per person across every lead source; each source keeps its own detailed record elsewhere.
// Nothing here throws: callers have already done the work being recorded, so a lost lead beats a visitor error.

import { connect } from '../db/DBClientService.js'
import { tableMissing } from '../db/RowService.js'
import { briefFrom, campaignFrom, line, referrerHost, usableEmail } from './LeadRecordService.js'

export const SPINE = 'leads'

/**
 * Must match the table's check constraint; a new source needs both edits.
 * `configurator` and `payment` no longer write but their rows remain, so the console still filters on them.
 */
export const SOURCES = Object.freeze({
  configurator: 'configurator',
  payment: 'payment',
  contact: 'contact',
  tools: 'tools',
  speedCheck: 'speed-check',
  ad: 'ad',
  outreachReply: 'outreach-reply',
  call: 'call',
})

export const MOMENTS = Object.freeze({
  contacted: 'contacted_at',
  replied: 'replied_at',
  enquired: 'enquired_at',
  checkout: 'checkout_at',
  bought: 'bought_at',
  unsubscribed: 'unsubscribed_at',
})

/** The studio's own domains: its test entries and looped-back outreach replies are not leads. */
const OWN_DOMAINS = [
  'taylorurl.com',
  'baytownwebdevelopment.com',
  'gettaylorurl.com',
  'baytownwebdesign.com',
  'lonestarsite.com',
]

const LIMITS = { line: 200, note: 2000, ref: 200 }

/**
 * Whether an address is on one of the studio's own domains.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function ownAddress(value) {
  const address = usableEmail(value)
  if (!address) return false
  const domain = address.slice(address.lastIndexOf('@') + 1)
  return OWN_DOMAINS.some(name => domain === name || domain.endsWith(`.${name}`))
}

function block(value, limit = LIMITS.note) {
  if (typeof value !== 'string') return null
  const trimmed = value.replace(/\r\n/g, '\n').trim().slice(0, limit)
  return trimmed || null
}

/**
 * Campaign tags with absent ones dropped, so an untagged visit stores null rather than five nulls in jsonb.
 *
 * @param {unknown} held
 * @returns {object|null}
 */
function tagsFrom(held) {
  const tags = campaignFrom(held)
  const kept = Object.fromEntries(Object.entries(tags).filter(([, value]) => value))
  return Object.keys(kept).length ? kept : null
}

/**
 * Where an arrival came from: its campaign tags, or the referring host only when there are no tags.
 * Shared with sources that keep their own record so both file the same answer.
 *
 * @param {{campaign?: unknown, referrer?: unknown}} [arrival] What the page posted.
 * @returns {{campaign: object|null, referrer: string|null}}
 */
export function arrivalFrom({ campaign = null, referrer = null } = {}) {
  const tags = tagsFrom(campaign)
  return { campaign: tags, referrer: tags ? null : referrerHost(referrer) }
}

/**
 * The last ten digits, so (555) 555-0100 and (555) 555-0100 match. Must match the database's own calculation.
 *
 * @param {unknown} value
 * @returns {string|null}
 */
export function phoneDigits(value) {
  if (typeof value !== 'string') return null
  const digits = value.replace(/\D/g, '')
  return digits.length >= 10 ? digits.slice(-10) : null
}

/**
 * Records a lead or updates that person's row through the `lead_record` function, which keeps the first
 * source, campaign and referrer and never overwrites a field with nothing. Leads with no email or phone are refused.
 *
 * @param {object} lead
 * @param {string} lead.source One of `SOURCES`.
 * @param {string} [lead.ref] The row this came from in the door's own record.
 * @param {string} [lead.email]
 * @param {string} [lead.name]
 * @param {string} [lead.phone]
 * @param {string} [lead.business]
 * @param {string} [lead.trade]
 * @param {string} [lead.website]
 * @param {string} [lead.town]
 * @param {string} [lead.note]
 * @param {Array<{label: string, value: string}>} [lead.brief]
 * @param {object} [lead.campaign] The tags the visit arrived on.
 * @param {string} [lead.referrer] Kept as a host, and only when there are no tags.
 * @param {string} [lead.path]
 * @param {number} [lead.step] Configurator screen reached; absent, not zero, for sources without screens.
 * @param {object} [db] A service-role client, or null to build one.
 * @returns {Promise<{id: string, fresh: boolean}|null>} The row, and whether this call created it.
 */
export async function keepLead(
  {
    source,
    ref = null,
    email = null,
    name = null,
    phone = null,
    business = null,
    trade = null,
    website = null,
    town = null,
    note = null,
    brief = null,
    campaign = null,
    referrer = null,
    path = null,
    step = null,
  },
  db = connect()?.db || null
) {
  // Checked here so an unknown source drops one lead instead of raising a constraint error.
  if (!db || !Object.values(SOURCES).includes(source)) return null

  const address = usableEmail(email)
  // The studio testing its own forms; skipped so nobody has to clear these by hand.
  if (address && ownAddress(address)) return null

  const arrival = arrivalFrom({ campaign, referrer })

  const { data, error } = await db.rpc('lead_record', {
    p_source: source,
    p_source_ref: line(ref, LIMITS.ref),
    p_email: address,
    p_name: line(name, LIMITS.line),
    p_phone: line(phone, LIMITS.line),
    p_business: line(business, LIMITS.line),
    p_trade: line(trade, LIMITS.line),
    p_website: line(website, LIMITS.line),
    p_town: line(town, LIMITS.line),
    p_note: block(note),
    // Both arrive from a browser and are read back against a closed shape
    // rather than stored as posted. A brief is a dozen short answers somebody
    // reads before writing back, and a campaign is joined against outreach's
    // own records; neither is a place for whatever a stranger cared to send.
    p_brief: briefFrom(brief),
    p_campaign: arrival.campaign,
    p_referrer: arrival.referrer,
    p_path: line(path, LIMITS.line),
    // Bounded to a screen that could exist, so a posted number cannot put a
    // lead on a step no page ever drew.
    p_step: Number.isFinite(step) ? Math.max(0, Math.min(20, Math.trunc(step))) : null,
  })

  if (error) {
    // A missing function means the deploy ran ahead of its migration; only the lead is lost.
    if (!tableMissing(error) && error.code !== 'PGRST202') {
      console.error('leads: the lead was not kept: %s', error.message)
    }
    return null
  }
  if (!data?.lead_id) return null
  return { id: data.lead_id, fresh: data.fresh === true }
}

/**
 * Stamps the first time a lead reached a moment, matched by email or else phone. Later calls leave it alone.
 *
 * @param {string} moment One of `MOMENTS`.
 * @param {{email?: string, phone?: string}} who
 * @param {object} [db] A service-role client, or null to build one.
 * @returns {Promise<boolean>} Whether a row was stamped.
 */
export async function markLead(moment, who, db = connect()?.db || null) {
  const column = MOMENTS[moment]
  if (!db || !column) return false

  const address = usableEmail(who?.email)
  const digits = phoneDigits(who?.phone)
  if (!address && !digits) return false

  const now = new Date().toISOString()
  let query = db
    .from(SPINE)
    .update({ [column]: now, last_seen: now, updated_at: now })
    .is(column, null)
  query = address ? query.eq('email', address) : query.eq('phone_digits', digits)

  const { error } = await query
  if (error && !tableMissing(error)) {
    console.error('leads: %s was not stamped: %s', moment, error.message)
  }
  return !error
}
