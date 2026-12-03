// The one reader of a saved proposal profile, shared by the pay page, the checkout endpoint and its tests.
// Prices come in as dollars and leave as cents for Stripe; a fraction of a cent is refused as a typo.
// Agency estimates are display only and never charged.

// Stripe has no quarterly interval, so quarterly is 3 months. months is used to find the shortest.
export const PERS = {
  once: { word: 'One time', months: 0, perYear: 0 },
  month: { word: 'Monthly', months: 1, perYear: 12, interval: 'month', count: 1, period: 'month' },
  quarter: {
    word: 'Quarterly',
    months: 3,
    perYear: 4,
    interval: 'month',
    count: 3,
    period: 'quarter',
  },
  year: { word: 'Yearly', months: 12, perYear: 1, interval: 'year', count: 1, period: 'year' },
}

// Guards against an extra zero typed by mistake, matching the manual payment link's limit.
const LINE_CEILING_CENTS = 5000000

// 18 random bytes, base64url.
export const PROPOSAL_KEY = /^[A-Za-z0-9_-]{24}$/

/**
 * A dollar price as whole cents, or null if it is not a valid one.
 * @param {unknown} price
 * @returns {number|null}
 */
export function centsOf(price) {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return null
  const cents = Math.round(price * 100)
  if (Math.abs(cents - price * 100) > 1e-6) return null
  if (cents > LINE_CEILING_CENTS) return null
  return cents
}

// null when the line has no estimate, undefined when it has one that is not valid.
function estimateOf(price) {
  if (price === undefined || price === null) return null
  const cents = centsOf(price)
  return cents === null ? undefined : cents
}

/**
 * One profile line, or null if it is not valid. agency is null on profiles saved without estimates.
 * @param {unknown} raw A line as the skill saved it.
 * @returns {{name: string, cents: number, per: string, extra: string,
 *   agency: number|null, agencySetup: number}|null}
 */
export function lineOf(raw) {
  if (!raw || typeof raw !== 'object') return null
  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  if (!name || name.length > 120) return null
  const per = raw.per ?? 'once'
  if (!Object.prototype.hasOwnProperty.call(PERS, per)) return null
  const cents = centsOf(raw.price)
  if (cents === null) return null
  const extra = typeof raw.extra === 'string' ? raw.extra.trim().slice(0, 120) : ''
  const agency = estimateOf(raw.agency)
  const agencySetup = estimateOf(raw.agency_setup)
  if (agency === undefined || agencySetup === undefined) return null
  if (agency === null && agencySetup !== null) return null
  return { name, cents, per, extra, agency, agencySetup: agencySetup ?? 0 }
}

/**
 * Every line, or null if any one is invalid: a dropped line would make the total disagree with the printed sheet.
 * @param {unknown} list
 * @returns {Array<{name: string, cents: number, per: string, extra: string}>|null}
 */
export function linesOf(list) {
  if (!Array.isArray(list)) return null
  const lines = list.map(lineOf)
  return lines.every(Boolean) ? lines : null
}

export function billingWord(line) {
  return line.cents === 0 ? 'No charge' : PERS[line.per].word
}

// Cents to `$2,500`, or `$12.50` when there are cents.
export function money(cents) {
  const dollars = cents / 100
  return Number.isInteger(dollars)
    ? `$${dollars.toLocaleString('en-US')}`
    : `$${dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * today is the pre-tax checkout charge: one-time lines plus the first period of each recurring line.
 * rows match the printed sheet's totals.
 * @param {Array<{cents: number, per: string}>} lines
 * @returns {{today: number, rows: Array<[string, number]>}}
 */
export function totals(lines) {
  const today = lines.reduce((sum, line) => sum + line.cents, 0)
  const once = lines.filter(line => line.per === 'once').reduce((sum, line) => sum + line.cents, 0)
  const yearly = lines
    .filter(line => line.per !== 'once')
    .reduce((sum, line) => sum + line.cents * PERS[line.per].perYear, 0)
  if (yearly && once) {
    return {
      today,
      rows: [
        ['First year', once + yearly],
        ['Each year after', yearly],
      ],
    }
  }
  if (yearly) return { today, rows: [['Per year', yearly]] }
  return { today, rows: [['Total', once]] }
}

/**
 * Agency totals, or null if any line lacks an estimate, since leaving one out would make the agency look cheaper.
 * @param {Array<{per: string, agency: number|null, agencySetup: number}>} lines
 * @returns {Array<[string, number]>|null}
 */
export function agencyTotals(lines) {
  const theirs = agencyLines(lines)
  return theirs ? totals(theirs).rows : null
}

// Agency setups are added as a single one-time line.
function agencyLines(lines) {
  if (!lines.length || lines.some(line => line.agency === null || line.agency === undefined)) {
    return null
  }
  const setups = lines.reduce((sum, line) => sum + (line.agencySetup || 0), 0)
  const priced = lines.map(line => ({ cents: line.agency, per: line.per }))
  return setups ? [...priced, { cents: setups, per: 'once' }] : priced
}

function yearsOf(lines) {
  const once = lines.filter(line => line.per === 'once').reduce((sum, line) => sum + line.cents, 0)
  const yearly = lines
    .filter(line => line.per !== 'once')
    .reduce((sum, line) => sum + line.cents * PERS[line.per].perYear, 0)
  return { first: once + yearly, after: yearly }
}

/**
 * Savings versus an agency, in cents, or null if the agency total cannot be worked out.
 * @param {Array<{cents: number, per: string, agency: number|null, agencySetup: number}>} lines
 * @returns {{first: number, after: number}|null}
 */
export function savingsOf(lines) {
  const theirs = agencyLines(lines)
  if (!theirs) return null
  const a = yearsOf(theirs)
  const b = yearsOf(lines)
  return { first: a.first - b.first, after: a.after - b.after }
}

/**
 * The ticked add-ons as lines, or an error. Names must match the profile exactly; unknown or repeated names are refused.
 * @param {Array<{name: string}>} offered The add-ons on the profile.
 * @param {unknown} names What the page sent.
 * @returns {{lines: Array<object>}|{error: string}}
 */
export function picked(offered, names) {
  if (names === undefined || names === null) return { lines: [] }
  if (!Array.isArray(names) || names.some(name => typeof name !== 'string')) {
    return { error: 'The add-ons have to be a list of names.' }
  }
  if (new Set(names).size !== names.length) return { error: 'An add-on was named twice.' }
  const lines = []
  for (const name of names) {
    const line = offered.find(addon => addon.name === name)
    if (!line) return { error: `${name} is not an add-on on this proposal.` }
    lines.push(line)
  }
  return { lines }
}

/**
 * Stripe needs one interval per subscription, so the shortest recurring interval becomes the subscription.
 * Other recurring lines are charged once now and get their own subscription after payment. $0 lines are left off.
 * @param {Array<{name: string, cents: number, per: string}>} lines
 * @returns {{
 *   mode: 'payment'|'subscription',
 *   base: string|null,
 *   now: Array<{line: object, recurring: object|null}>,
 *   later: Array<object>,
 * }}
 */
export function checkoutPlan(lines) {
  const charged = lines.filter(line => line.cents > 0)
  const recurring = charged.filter(line => line.per !== 'once')
  if (!recurring.length) {
    return {
      mode: 'payment',
      base: null,
      now: charged.map(line => ({ line, recurring: null })),
      later: [],
    }
  }
  const base = recurring.reduce(
    (shortest, line) => (PERS[line.per].months < PERS[shortest].months ? line.per : shortest),
    recurring[0].per
  )
  return {
    mode: 'subscription',
    base,
    now: charged.map(line => ({ line, recurring: line.per === base ? PERS[base] : null })),
    later: recurring.filter(line => line.per !== base),
  }
}
