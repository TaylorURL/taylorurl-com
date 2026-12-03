// One rule shared by the site status endpoint and the Monday reminders, so they never disagree.
// Pure: callers pass in `now`, so tests can check exact day boundaries.

/** Days an invoice may sit unpaid past the day it was owed before its site goes offline. */
export const PAUSE_AFTER_DAYS = 7

const DAY_SECONDS = 24 * 60 * 60

/**
 * When an invoice was owed, in Unix seconds. Card-charged invoices have no due date,
 * so the moment they were finalized counts instead.
 * @param {object} invoice A Stripe invoice.
 * @returns {number|null}
 */
export function owedSince(invoice) {
  if (!invoice) return null
  const owed =
    invoice.due_date || invoice.status_transitions?.finalized_at || invoice.created || null
  return Number.isFinite(owed) ? owed : null
}

/**
 * Whole days an invoice is past due; 0 if it is not due yet.
 * @param {object} invoice A Stripe invoice.
 * @param {Date} now The moment being asked about.
 * @returns {number}
 */
export function daysLate(invoice, now) {
  const owed = owedSince(invoice)
  if (owed === null) return 0
  const seconds = Math.floor(now.getTime() / 1000) - owed
  return seconds > 0 ? Math.floor(seconds / DAY_SECONDS) : 0
}

/**
 * True only for an open invoice with money left; void and uncollectible ones never take a site down.
 * @param {object} invoice A Stripe invoice.
 * @returns {boolean}
 */
export function isOwed(invoice) {
  return invoice?.status === 'open' && (invoice.amount_remaining ?? invoice.amount_due ?? 0) > 0
}

/**
 * Whether this invoice takes its client's site offline.
 * @param {object} invoice A Stripe invoice.
 * @param {Date} now The moment being asked about.
 * @returns {boolean}
 */
export function holdsSite(invoice, now) {
  return isOwed(invoice) && daysLate(invoice, now) >= PAUSE_AFTER_DAYS
}

/**
 * A site name as the client-site table keys it: bare lowercase host, no scheme or `www.`.
 * @param {unknown} value
 * @returns {string|null} The host, or null where there is no host to read.
 */
export function siteName(value) {
  if (typeof value !== 'string') return null
  const host = value
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/[/?#:].*$/, '')
    .replace(/^www\./, '')
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null
}
