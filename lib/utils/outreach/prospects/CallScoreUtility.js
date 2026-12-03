/**
 * Ranks the Call List: owner × need × budget ÷ 10,000, each 0 to 100, so a weak reading on any one sinks the business.
 * Lifts close half the gap to 100 rather than adding points, so the score stays under 100.
 */

import { dayIn } from '../../time/ZoneUtility.js'
import { NEW_BUSINESS_SOURCE, outcomeOf, presenceOf } from './CallUtility.js'
import { hostOf, platformOf } from './PlatformUtility.js'
import { companyOfOne, storefrontOf } from './CompanyUtility.js'
import { socialBoost } from './SocialUtility.js'

export { storefrontOf }

export const NEW_DAYS = 365
export const FRESH_DAYS = 90
export const FRESH_BOOST = 1.5

export const NO_STOREFRONT_LIFT = 0.5
export const NEW_LIFT = 0.5

export const SITE_POINTS = Object.freeze({
  none: 100,
  social: 85,
  booking: 60,
  portal: 60,
  own: 25,
  // A site on a company under a year old is usually a template or holding page, so it still needs one.
  newOwn: 70,
})

/** Below this many listings a trade uses the whole table's site share. */
export const SHARE_LISTINGS = 20

export const BUDGET_FLOOR = 20

/** Picked-up calls a trade needs before its own call results replace the Census readings. */
export const MEASURED_AFTER = 20

export const INTEREST_RANGE = Object.freeze([0.5, 1.5])

export const TWO_NUMBERS_BOOST = 1.25

export const NAME_BOOST = 1.25

export const CONFIRMED_NAME_BOOST = 1.3

export const CONFIRMED_CELL_OWNER = 100

/** Floor, not a fixed score: a single-source owner number may be stale or wrong. */
export const UNCONFIRMED_CELL_OWNER = 90

export const OLD_YEARS = 20

export const OFFICERS_STAFFED = 3

export const LOCATIONS_STAFFED = 2

const NO_READING = Object.freeze({ solo: 0.5, budget: 60 })

function tradeKey(trade) {
  return String(trade ?? '')
    .trim()
    .toLowerCase()
}

/** Median of the finite values, or null when there are none. */
export function median(values) {
  const sorted = values.filter(Number.isFinite).sort((one, two) => one - two)
  if (!sorted.length) return null
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value))
}

/**
 * Indexes `call_trade_metrics` by trade, with medians for missing trades and the sales range Budget scales between.
 * @param {Array<{trade: string, solo_share: number|string, avg_sales: number|string|null}>} rows
 */
export function tradeTable(rows = []) {
  const byTrade = new Map()
  for (const row of rows) {
    const solo = Number(row?.solo_share)
    if (!row?.trade || !Number.isFinite(solo)) continue
    const sales =
      row.avg_sales === null || row.avg_sales === undefined ? NaN : Number(row.avg_sales)
    byTrade.set(tradeKey(row.trade), {
      solo,
      sales: Number.isFinite(sales) && sales > 0 ? sales : null,
    })
  }
  const held = [...byTrade.values()]
  const sales = held.map(one => one.sales).filter(value => value !== null)
  return {
    byTrade,
    solo: median(held.map(one => one.solo)),
    sales: median(sales),
    low: sales.length ? Math.min(...sales) : null,
    high: sales.length ? Math.max(...sales) : null,
  }
}

/**
 * Share of listings with their own site, per trade (20+ listings only) and overall.
 * @param {Array<{trade: string|null, site_kind: string|null}>} listings
 */
export function tradeSites(listings = []) {
  const counts = new Map()
  let all = 0
  let own = 0
  for (const one of listings) {
    const has = one?.site_kind === 'own'
    all += 1
    if (has) own += 1
    if (!one?.trade) continue
    const key = tradeKey(one.trade)
    const held = counts.get(key) ?? { listings: 0, own: 0 }
    held.listings += 1
    if (has) held.own += 1
    counts.set(key, held)
  }
  const byTrade = new Map()
  for (const [key, held] of counts) {
    if (held.listings >= SHARE_LISTINGS) byTrade.set(key, held.own / held.listings)
  }
  return { byTrade, overall: all ? own / all : 0 }
}

/**
 * Picked-up, front-desk and interested call counts, per trade and overall.
 * @param {Array<{outcome: string, interested: boolean|null, trade: string|null}>} calls
 */
export function tradeCalls(calls = []) {
  const blank = () => ({ reached: 0, frontDesk: 0, interested: 0 })
  const byTrade = new Map()
  const all = blank()
  for (const call of calls) {
    const outcome = outcomeOf(call?.outcome)
    if (!outcome?.pickedUp) continue
    const key = call?.trade ? tradeKey(call.trade) : null
    const held = key ? (byTrade.get(key) ?? blank()) : null
    for (const tally of held ? [all, held] : [all]) {
      tally.reached += 1
      // A front desk's interest is not the business's, so it is not counted.
      if (outcome.frontDesk) tally.frontDesk += 1
      else if (call.interested === true) tally.interested += 1
    }
    if (key) byTrade.set(key, held)
  }
  return { byTrade, all }
}

/** Builds the shared facts scoreOf needs; build once per list read. */
export function factsOf({ metrics = [], listings = [], calls = [] } = {}) {
  return { trades: tradeTable(metrics), sites: tradeSites(listings), calls: tradeCalls(calls) }
}

function measuredOf(facts, key) {
  const held = facts?.calls?.byTrade?.get(key)
  return held && held.reached >= MEASURED_AFTER ? held : null
}

/**
 * Returns `none`, `social`, `booking`, `portal` or `own`. New companies are read off their website,
 * because the mirror files them as having no site.
 */
export function siteOf(row) {
  if (row?.source !== NEW_BUSINESS_SOURCE && row?.site_kind !== 'own') return presenceOf(row)
  const host = hostOf(row?.website)
  if (!host) return 'none'
  if (platformOf(host)) return presenceOf({ ...row, site_kind: 'social' })
  return 'own'
}

function tenDigits(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
  return ten.length === 10 ? ten : null
}

/** The owner's number as ten digits, or null when missing or the same as the main line (which rings the front desk). */
export function ownerDigits(row) {
  const owner = tenDigits(row?.owner_phone)
  return owner && owner !== tenDigits(row?.phone) ? owner : null
}

/** Calendar days since the date in the studio's zone; null without a date, 0 for a future date. */
export function daysSince(date, now = new Date()) {
  const [year, month, day] = String(date ?? '')
    .split('-')
    .map(Number)
  if (!year || !month || !day) return null
  const [thisYear, thisMonth, today] = dayIn(now).split('-').map(Number)
  const days =
    (Date.UTC(thisYear, thisMonth - 1, today) - Date.UTC(year, month - 1, day)) / 86_400_000
  return Math.max(0, Math.round(days))
}

export function nameKnown(row) {
  return Boolean(String(row?.owner_name ?? '').trim())
}

export function nameConfirmed(row) {
  return nameKnown(row) && row?.owner_name_confirmed === true
}

/**
 * @returns {'confirmed'|'unconfirmed'|null}
 */
export function cellOf(row) {
  if (!ownerDigits(row)) return null
  return row?.owner_phone_confirmed === true ? 'confirmed' : 'unconfirmed'
}

/**
 * Owner's number first, then the main line, then sibling listings' numbers only for one-location companies
 * (otherwise they ring other branches).
 * @returns {string[]}
 */
export function numbersOf(row) {
  const company = companyFor(row)
  const seen = new Set()
  const add = phone => {
    const ten = tenDigits(phone)
    if (ten) seen.add(ten)
  }
  add(ownerDigits(row))
  add(row?.phone)
  if ((company.locations ?? 1) <= 1) for (const ten of company.numbers ?? []) add(ten)
  return [...seen]
}

/** The row's company from `companiesOf`, or a company of the row alone. */
export function companyFor(row) {
  return row?.company ?? companyOfOne(row)
}

function yearsBefore(date, years, now) {
  const [year, month, day] = String(date ?? '')
    .split('-')
    .map(Number)
  if (!year || !month || !day) return null
  const then = `${String(year + years).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return then <= dayIn(now)
}

/**
 * Staffed means 2+ locations, registered 20+ years ago, or 3+ officers; a missing date or count says nothing.
 * @returns {{locations: number, registered: number|null, officers: number|null,
 *   old: boolean, staffed: boolean}}
 */
export function sizeOf(row, now = new Date()) {
  const company = companyFor(row)
  const locations = company.locations ?? 1
  const registeredOn = company.registeredOn ?? row?.registered_on ?? null
  const officers = company.officers ?? row?.officer_count ?? null
  const old = yearsBefore(registeredOn, OLD_YEARS, now) === true
  return {
    locations,
    registered: registeredOn ? Number(String(registeredOn).slice(0, 4)) : null,
    officers: Number.isInteger(officers) ? officers : null,
    old,
    staffed:
      locations >= LOCATIONS_STAFFED ||
      old ||
      (Number.isInteger(officers) && officers >= OFFICERS_STAFFED),
  }
}

/** The supplier/wholesaler industry the company is read by, or null to use its trade. */
export function industryFor(row) {
  return companyFor(row).industry ?? null
}

function readingOf(row, facts) {
  const byTrade = facts?.trades?.byTrade
  const industry = industryFor(row)
  return (industry && byTrade?.get(industry)) || byTrade?.get(tradeKey(row?.trade)) || null
}

export function soloOf(row, facts) {
  return readingOf(row, facts)?.solo ?? facts?.trades?.solo ?? NO_READING.solo
}

export function ownerScore(row, facts, now = new Date()) {
  const cell = cellOf(row)
  if (cell === 'confirmed') return CONFIRMED_CELL_OWNER
  const solo = soloOf(row, facts)
  // A supplier filed under a trade uses its industry's Census reading, not the trade's calls.
  const measured = industryFor(row) ? null : measuredOf(facts, tradeKey(row?.trade))
  let score = measured
    ? (100 * (measured.reached - measured.frontDesk)) / measured.reached
    : 100 * solo
  if (storefrontOf(row?.address) === false) score += (100 - score) * NO_STOREFRONT_LIFT
  const age = daysSince(row?.formed_on, now)
  if (age !== null && age <= NEW_DAYS) score += (100 - score) * NEW_LIFT
  // Staffed businesses are capped at the Census "with staff" share: the owner rarely answers.
  if (sizeOf(row, now).staffed) score = Math.min(score, 100 * (1 - solo))
  if (cell === 'unconfirmed') score = Math.max(score, UNCONFIRMED_CELL_OWNER)
  return score
}

export function shareOf(row, facts) {
  return facts?.sites?.byTrade?.get(tradeKey(row?.trade)) ?? facts?.sites?.overall ?? 0
}

export function needScore(row, facts, now = new Date()) {
  const site = siteOf(row)
  const age = daysSince(row?.formed_on, now)
  const points =
    site === 'own' && row?.source === NEW_BUSINESS_SOURCE && age !== null && age <= NEW_DAYS
      ? SITE_POINTS.newOwn
      : SITE_POINTS[site]
  let need = points * (0.5 + shareOf(row, facts) / 2)
  const measured = measuredOf(facts, tradeKey(row?.trade))
  const all = facts?.calls?.all
  const owners = measured ? measured.reached - measured.frontDesk : 0
  const allOwners = all ? all.reached - all.frontDesk : 0
  const overall = allOwners ? all.interested / allOwners : 0
  if (measured && owners > 0 && overall > 0) {
    need *= clamp(measured.interested / owners / overall, ...INTEREST_RANGE)
  }
  return Math.min(100, need)
}

export function budgetScore(row, facts) {
  const table = facts?.trades
  if (!table?.low || !table?.high || table.high <= table.low) return NO_READING.budget
  const sales = readingOf(row, facts)?.sales ?? table.sales
  const spread =
    (Math.log(sales) - Math.log(table.low)) / (Math.log(table.high) - Math.log(table.low))
  return BUDGET_FLOOR + (100 - BUDGET_FLOOR) * clamp(spread, 0, 1)
}

/**
 * Scores a business; `total` comes from the unrounded scores and is what the list sorts on.
 * @param {object} row A business, optionally with `formed_on`, `company` and `engaged_back`.
 * @param {ReturnType<typeof factsOf>} facts
 * @param {Date} [now]
 */
export function scoreOf(row, facts, now = new Date()) {
  const owner = ownerScore(row, facts, now)
  const need = needScore(row, facts, now)
  const budget = budgetScore(row, facts)
  const age = daysSince(row?.formed_on, now)
  const fresh = age !== null && age <= FRESH_DAYS
  const named = nameKnown(row)
  const confirmed = nameConfirmed(row)
  const boost = confirmed ? CONFIRMED_NAME_BOOST : named ? NAME_BOOST : 1
  const numbers = numbersOf(row).length
  const social = socialBoost(row)
  const total =
    ((owner * need * budget) / 10_000) *
    (fresh ? FRESH_BOOST : 1) *
    boost *
    (numbers >= 2 ? TWO_NUMBERS_BOOST : 1) *
    social
  return {
    owner: Math.round(owner),
    need: Math.round(need),
    budget: Math.round(budget),
    total: Math.round(total * 10) / 10,
    fresh,
    named,
    nameConfirmed: confirmed,
    cell: cellOf(row),
    numbers,
    engagedBack: row?.engaged_back?.interest ?? null,
    socialBoost: social,
    share: shareOf(row, facts),
    storefront: storefrontOf(row?.address),
    site: siteOf(row),
    industry: industryFor(row),
    size: sizeOf(row, now),
  }
}
