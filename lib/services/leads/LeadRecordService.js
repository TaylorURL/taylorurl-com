// One row per address. Lead progress is stored as separate timestamps, since a lead can be bought without enquiring.
// The field readers here are shared with LeadSpineService so both tables measure fields the same way.

import { connect } from '../db/DBClientService.js'
import { tableMissing } from '../db/RowService.js'
import { CAMPAIGN_FIELDS } from '../../../src/services/leads/CampaignService.js'

export const LEADS = 'start_leads'

/** Closed set, so a caller cannot stamp an arbitrary column. */
const MOMENTS = {
  enquired: 'enquired_at',
  checkout: 'checkout_at',
  bought: 'bought_at',
}

const LIMITS = { email: 254, tag: 200, referrer: 300 }

const BRIEF = { rows: 20, label: 60, value: 400 }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * A plausible address, lowercased so one person never reads as two in mail; otherwise null.
 *
 * @param {unknown} value
 * @returns {string|null}
 */
export function usableEmail(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().toLowerCase()
  if (trimmed.length < 5 || trimmed.length > LIMITS.email) return null
  return EMAIL_PATTERN.test(trimmed) ? trimmed : null
}

/**
 * Reserved by RFC 2606 and RFC 6761: mail to them hard-bounces and hurts the sending domain.
 * Subdomains count too, so the whole domain is matched.
 */
const RESERVED_DOMAINS = [
  'example.com',
  'example.net',
  'example.org',
  'test',
  'invalid',
  'localhost',
  'example',
]

/**
 * Whether mail to an address could reach a person; stricter than `usableEmail`, never looser.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function deliverable(value) {
  const address = usableEmail(value)
  if (!address) return false
  const domain = address.slice(address.lastIndexOf('@') + 1)
  return !RESERVED_DOMAINS.some(name => domain === name || domain.endsWith(`.${name}`))
}

/** A trimmed single-line field, capped, or null where the column takes one. */
export function line(value, limit) {
  if (typeof value !== 'string') return null
  const trimmed = value.replace(/\s+/g, ' ').trim().slice(0, limit)
  return trimmed || null
}

/**
 * Campaign tags from the page, limited to the known columns; anything else is dropped.
 *
 * @param {unknown} held
 * @returns {Record<string, string|null>}
 */
export function campaignFrom(held) {
  const tags = {}
  for (const key of CAMPAIGN_FIELDS) {
    tags[key] = held && typeof held === 'object' ? line(held[key], LIMITS.tag) : null
  }
  return tags
}

/**
 * The referrer's host only, or null when it is not an http(s) address with a real host.
 * Paths are dropped because they can carry searches or tracking IDs. A bare host reads the same.
 *
 * @param {unknown} value A page address, or a host.
 * @returns {string|null}
 */
export function referrerHost(value) {
  const held = line(value, LIMITS.referrer)
  if (!held || /\s/.test(held)) return null
  let address
  try {
    address = new URL(/^[a-z][a-z0-9+.-]*:/i.test(held) ? held : `https://${held}`)
  } catch {
    return null
  }
  if (address.protocol !== 'https:' && address.protocol !== 'http:') return null
  const host = address.hostname.toLowerCase().replace(/\.$/, '')
  return /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(host) ? host : null
}

/**
 * Form rows as `{label, value}` pairs, trimmed and capped.
 *
 * @param {unknown} held
 * @returns {Array<{label: string, value: string}>|null} Null when nothing is worth keeping,
 *   so an empty report never erases an earlier brief.
 */
export function briefFrom(held) {
  if (!Array.isArray(held)) return null

  const rows = []
  for (const row of held) {
    if (rows.length >= BRIEF.rows) break
    if (!row || typeof row !== 'object') continue
    const label = line(row.label, BRIEF.label)
    const value = line(row.value, BRIEF.value)
    if (label && value) rows.push({ label, value })
  }
  return rows.length ? rows : null
}

/**
 * Stamps the time a lead reached a moment, once. Never throws: failing to record is better than failing the buyer.
 *
 * @param {string} moment One of `MOMENTS`.
 * @param {string} email The address it happened under.
 * @param {object} [db] A service-role client, or null to build one.
 * @returns {Promise<boolean>} Whether a row was stamped.
 */
export async function markLead(moment, email, db = connect()?.db || null) {
  const column = MOMENTS[moment]
  if (!db || !column) return false

  const address = usableEmail(email)
  if (!address) return false

  const { error } = await db
    .from(LEADS)
    .update({ [column]: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('email', address)
    .is(column, null)

  if (error && !tableMissing(error)) {
    console.error('leads: %s was not stamped: %s', moment, error.message)
  }
  return !error
}

/**
 * Whether the address is on the suppression list. A failed read answers true, so it errs toward not sending.
 *
 * @param {object} db A service-role client.
 * @param {string} email
 * @returns {Promise<boolean>}
 */
export async function suppressed(db, email) {
  const { data, error } = await db
    .from('suppression')
    .select('email')
    .eq('email', email)
    .maybeSingle()
  if (error) {
    if (tableMissing(error)) return false
    console.error('leads: the suppression list did not answer: %s', error.message)
    return true
  }
  return Boolean(data)
}
