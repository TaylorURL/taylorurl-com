/**
 * A row in `start_leads`, and the reading and stamping every caller does of one.
 *
 * The table is one row per address. Nothing writes a new one now, and the rows
 * already in it are worked: the console lists them, answers them and takes an
 * address off the list, and this is what says whether a given address is one a
 * message can be sent to at all.
 *
 * What happens to a lead is written as times rather than as a stage. A lead can
 * be enquired and bought, or bought without ever enquiring, and a single column
 * holding a word would have to pick one of those to forget. Each fact stands on
 * its own and reading them together is the caller's business.
 *
 * The readers here are shared with `spine.js`, which is the table every door
 * writes to now. A field measured two ways is a field the two tables disagree
 * about, so the measuring is written once and both read it.
 */

import { connect } from '../db/DBClientService.js'
import { tableMissing } from '../db/RowService.js'
import { CAMPAIGN_FIELDS } from '../../../src/services/leads/CampaignService.js'

/** Where a lead lives. */
export const LEADS = 'start_leads'

/**
 * The moments a lead can reach, and the column each is written in.
 *
 * Named here rather than passed as column names by the endpoints, so a caller
 * cannot stamp a column that is not one of these.
 */
const MOMENTS = {
  enquired: 'enquired_at',
  checkout: 'checkout_at',
  bought: 'bought_at',
}

/** Room for a real answer and nothing beyond it. */
const LIMITS = { email: 254, tag: 200, referrer: 300 }

/** How much of a brief is kept, and how long each half of a row may be. */
const BRIEF = { rows: 20, label: 60, value: 400 }

/** The shape an address has to take before it is worth a row. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * An address that could plausibly belong to somebody, lowercased.
 *
 * The column is citext, so the case does not decide identity; it is folded
 * here anyway because the address is also read back into a message and an
 * inbox line, and one person written two ways reads as two people.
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
 * Domains that exist so they can be written about, and can never carry mail.
 *
 * example.com, example.net and example.org are reserved by RFC 2606, and the
 * .test, .invalid, .localhost and .example top-level domains by RFC 6761. No
 * mailbox has ever existed behind any of them and none ever will, so a message
 * addressed to one is not a message somebody ignored - it is a hard bounce
 * charged against the domain the newsletter and the outreach pipeline send
 * from.
 *
 * Second-level names carry their subdomains with them, which is why the test
 * below reads the whole domain rather than only its last label.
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
 * Whether an address could ever reach a person.
 *
 * A stricter question than whether it is usable, and asked in a different
 * place: `usableEmail` decides whether a row is worth writing, and this decides
 * whether writing to that row would reach anybody. A test address typed into
 * the configurator is a perfectly good lead to record and a terrible one to
 * send to.
 *
 * An address that is not usable at all is not deliverable either, so the two
 * answers cannot disagree about the same string.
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
 * The campaign as the page held it, read against the closed set of columns.
 *
 * Whatever else the body carried is dropped rather than stored: these values
 * are joined against outreach's own records and read in a console, and neither
 * is a place to put whatever a stranger cared to put in a URL.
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
 * The host a visit came in from, read off whatever the page posted as its
 * referrer, or null where that is not the address of a page.
 *
 * Only the host is kept. The path of somebody else's page can carry a search a
 * person typed or an identifier a platform stamped on them, and none of it says
 * any more about where an arrival came from than the name of the site does: a
 * Facebook post is `m.facebook.com` whichever post it was, and a tagged link is
 * what names the post.
 *
 * It arrives from a browser and is read as such: a value that is not an http
 * address with a real host in it is no referrer at all, so a sentence or a
 * script posted in the field is dropped rather than kept as a source. A bare
 * host is read as one, so a value this has already reduced reads the same way
 * a second time.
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
 * What a form held, read back as rows a console can draw.
 *
 * It arrives from a browser and is read as such: anything that is not a pair of
 * strings is not a row, both halves are trimmed to a length something has to
 * render, and rows past the cap are dropped rather than stored. A brief is what
 * a person reads to decide whether to write back; it is not a place for
 * whatever a stranger cared to post.
 *
 * @param {unknown} held
 * @returns {Array<{label: string, value: string}>|null} The rows, or null
 *   where there is nothing worth keeping - which is what stops a report made
 *   before anything was picked erasing the brief a later one wrote.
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
 * Marks what a lead went on to do.
 *
 * Called from the endpoints that see it happen rather than worked out later by
 * joining tables, because the moments leave no other trace under the address:
 * an enquiry is delivered as mail and files no name.
 *
 * Every failure is swallowed. This runs after the thing it records has already
 * happened, and a lead that is missing a timestamp is worth less than a buyer
 * who met an error on the way to Stripe.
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
 * Whether an address is one this domain has been told not to write to.
 *
 * The same list the newsletter and the outreach pipeline answer to. A lead is
 * a person who typed an address into a form rather than one who asked to hear
 * from anybody, so the suppression list is the only thing standing between the
 * follow-up and somebody who has already said no once.
 *
 * A read that fails answers true. Refusing to send is the safe way to be
 * wrong.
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
