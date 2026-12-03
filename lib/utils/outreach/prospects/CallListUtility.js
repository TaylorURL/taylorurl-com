/**
 * Which scored businesses the Call List offers and why. Order comes from the call
 * score; each drop rule below exists because early calls hit unowned listings,
 * city lines, malls and chains. Pure: the caller reads the rows and the index.
 */

import {
  PHONE_ONLY_REASON,
  CALL_FIRST_REASON,
} from '../../../services/new-business/MirrorService.js'
import { hostOf, platformName } from './PlatformUtility.js'
import { engagedWords } from './EngagedUtility.js'
import { socialReason } from './SocialUtility.js'
import { isOperating } from './YouthUtility.js'
import { FRONT_DESK, isNewBusiness, pullOf, reviewsOf } from './CallUtility.js'
import { LOCATIONS_STAFFED, OFFICERS_STAFFED, siteOf } from './CallScoreUtility.js'
import { INDUSTRY_LABELS } from './CompanyUtility.js'

/** How many listings one name has to be on before it reads as a chain. */
export const CHAIN_LISTINGS = 3
/** Minimum distinct towns for a chain. */
export const CHAIN_TOWNS = 2
/** How many listings one number has to be on before it is not an owner's line. */
export const SHARED_NUMBER_LISTINGS = 3
/** Reviews against the trade, smoothed, past which a listing is not a small business. */
export const OUTLIER_PULL = 20
/** Listings with a review count a trade needs before its middle count is read. */
export const MEDIAN_LISTINGS = 8

/** Numbers that are a placeholder rather than a line: the 32-bit integer ceiling, written into a phone column. */
const PLACEHOLDER_NUMBERS = new Set(['2147483647', '2147483648'])

/** A brand shorter than this is a word, not a name, and is never read as a chain. */
const BRAND_MIN = 4

/**
 * A number as its ten digits, or null where it is not a whole US number.
 *
 * @param {string|null} phone
 * @returns {string|null}
 */
export function phoneKey(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
  return ten.length === 10 ? ten : null
}

/** Ten digits as a person writes them: (281) 862-9968. */
export function spokenNumber(ten) {
  return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`
}

/**
 * A name reduced to its brand key: drops an agent or branch after a spaced dash and
 * a trailing store number, and all punctuation, so "RE/MAX" and "Re Max" match.
 *
 * @param {string|null} name
 * @returns {string}
 */
export function brandOf(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/\s+[-–—|:]\s+.*$/, '')
    .replace(/\s*(#|no\.?|number)\s*\d+\s*$/, '')
    .replace(/[^a-z0-9]+/g, '')
}

/**
 * Counts of listings per brand and per number, plus every number already called
 * and the businesses it was called under.
 *
 * @param {Array<{name: string, phone: string, town: string}>} listings
 * @param {Array<{phone: string, prospect_id?: string}>} called Every call on record.
 */
export function indexOf(listings, called = []) {
  const brands = new Map()
  const numbers = new Map()
  for (const one of listings) {
    const brand = brandOf(one?.name)
    if (brand.length >= BRAND_MIN) {
      const held = brands.get(brand) ?? { listings: 0, towns: new Set() }
      held.listings += 1
      if (one?.town) held.towns.add(String(one.town).toLowerCase())
      brands.set(brand, held)
    }
    const number = phoneKey(one?.phone)
    if (number) {
      const held = numbers.get(number) ?? { listings: 0, names: new Set() }
      held.listings += 1
      held.names.add(brand)
      numbers.set(number, held)
    }
  }
  const rung = new Map()
  for (const one of called) {
    const number = phoneKey(one?.phone)
    if (!number) continue
    if (!rung.has(number)) rung.set(number, new Set())
    rung.get(number).add(one?.prospect_id ?? null)
  }
  return { brands, numbers, rung }
}

/**
 * Median review count per trade, only for trades with at least MEDIAN_LISTINGS rows.
 *
 * @param {object[]} rows
 * @returns {Map<string, number>}
 */
export function tradeMedians(rows) {
  const counts = new Map()
  for (const row of rows) {
    const reviews = reviewsOf(row)
    if (!row?.trade || reviews === null) continue
    if (!counts.has(row.trade)) counts.set(row.trade, [])
    counts.get(row.trade).push(reviews)
  }
  const medians = new Map()
  for (const [trade, held] of counts) {
    if (held.length < MEDIAN_LISTINGS) continue
    const sorted = held.sort((one, two) => one - two)
    const middle = Math.floor(sorted.length / 2)
    medians.set(
      trade,
      sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
    )
  }
  return medians
}

/** Whether the newest call reached the front desk, which keeps a business on the list. `calls` is newest first. */
export function atFrontDesk(row) {
  return (row?.calls ?? [])[0]?.outcome === FRONT_DESK
}

/**
 * Why a business is not offered, or null where it is.
 *
 * @param {object} row A business carrying its listing columns, `calls` newest
 *   first, and `trade_median` where its trade has one.
 * @param {ReturnType<typeof indexOf>} index
 * @returns {string|null}
 */
export function droppedFor(row, index) {
  if ((row?.calls ?? []).length && !atFrontDesk(row)) return 'already called'
  if (!isOperating(row)) return 'closed'
  const number = phoneKey(row?.phone)
  if (!number || PLACEHOLDER_NUMBERS.has(number)) return 'not a full phone number'
  const callers = index.rung.get(number)
  if (callers && [...callers].some(id => id !== row?.id)) {
    return 'number already called under another listing'
  }
  if (!isNewBusiness(row) && reviewsOf(row) === 0) return 'no reviews on Google'
  const shared = index.numbers.get(number)
  if (shared && shared.listings >= SHARED_NUMBER_LISTINGS && shared.names.size >= 2) {
    return 'number shared by several businesses'
  }
  const brand = index.brands.get(brandOf(row?.name))
  if (brand && brand.listings >= CHAIN_LISTINGS && brand.towns.size >= CHAIN_TOWNS) {
    return 'chain or franchise'
  }
  const pull = pullOf(row, row?.trade_median ?? null)
  if (pull !== null && pull >= OUTLIER_PULL) return 'far more reviews than its trade'
  return null
}

/**
 * Rows that pass, in input order; a repeat of a number already kept is dropped, so
 * the better-placed listing wins.
 *
 * @param {object[]} rows
 * @param {ReturnType<typeof indexOf>} index
 * @param {Set<string>} [taken] Numbers already on the list above these.
 */
export function kept(rows, index, taken = new Set()) {
  const out = []
  for (const row of rows) {
    if (droppedFor(row, index)) continue
    const number = phoneKey(row.phone)
    if (taken.has(number)) continue
    taken.add(number)
    out.push(row)
  }
  return out
}

/** Sort for never-called businesses: score, then newest registration, then id so the order is stable. */
export function byScore(one, two) {
  return (
    (two.score?.total ?? 0) - (one.score?.total ?? 0) ||
    String(two.formed_on ?? '').localeCompare(String(one.formed_on ?? '')) ||
    String(one.id).localeCompare(String(two.id))
  )
}

/** Sort for businesses waiting on the owner: soonest callback first, no time given last. */
export function byOwnerDue(one, two) {
  const at = row => Date.parse(row.calls?.[0]?.callback_at ?? '') || Infinity
  return at(one) - at(two) || String(one.id).localeCompare(String(two.id))
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** A calendar date as it is said, without a clock to put it in the wrong day. */
function saidDate(date) {
  const [year, month, day] = String(date ?? '')
    .split('-')
    .map(Number)
  if (!year || !month || !day) return null
  return `${MONTHS[month - 1]} ${day}, ${year}`
}

/** A platform's name without the article a sentence would put before it. */
function bare(name) {
  return String(name ?? '').replace(/^the\s+/i, '')
}

/** What a new company's own site, and the letter to it, come to in a line. */
function letterLine(row) {
  if (row?.stage === 'bounced') return 'Its email bounced'
  if (row?.stage === 'contacted') return 'Emailed, no reply yet'
  if (row?.skip_reason === CALL_FIRST_REASON) return 'Not emailed yet'
  if (row?.skip_reason === PHONE_ONLY_REASON || !row?.email) return 'No email address on its site'
  return null
}

/** Reasons a row carries at most. */
export const REASONS_MAX = 4

/** What a business really is, in a line, where it is not its trade. */
function industryLine(industry, trade) {
  const label = INDUSTRY_LABELS[industry]
  if (!label) return null
  return /contractor|electrician|plumber/i.test(String(trade ?? ''))
    ? `${label}, not a contractor`
    : label
}

/**
 * Up to REASONS_MAX plain reasons a business is on the list, strongest first. A
 * reply by email ranks above a Facebook reply because the business came to the studio.
 *
 * @param {object} row A business carrying its listing columns, `score` from
 *   `scoreOf`, `new_business` with `formed_on`, `engaged`, `engaged_back` and
 *   `call_due_reason` where they apply.
 * @returns {string[]}
 */
export function reasonsFor(row) {
  const said = []
  const answered = engagedWords(row?.engaged)
  if (answered) said.push(answered)
  const social = socialReason(row?.engaged_back)
  if (social) said.push(social)
  if (row?.call_due_reason) said.push(String(row.call_due_reason))
  if (row?.new_business) {
    const formed = saidDate(row.formed_on)
    said.push(formed ? `New business, registered ${formed}` : 'New business')
  }

  const size = row?.score?.size
  if (size?.locations >= LOCATIONS_STAFFED) said.push(`${size.locations} locations`)
  const industry = industryLine(row?.score?.industry, row?.trade)
  if (industry) said.push(industry)
  if (size?.old && size.registered) said.push(`Registered ${size.registered}`)
  if (size?.officers >= OFFICERS_STAFFED) said.push(`${size.officers} officers on file`)

  const site = row?.score?.site ?? siteOf(row)
  const name = bare(platformName(hostOf(row?.website)))
  if (site === 'none') said.push('No website')
  else if (site === 'social') said.push(`Only a ${name || 'social media'} page`)
  else if (site === 'booking') said.push(`Only a ${name || 'booking'} booking page`)
  else if (site === 'portal') said.push(`Only a ${name || 'directory'} listing`)
  else if (row?.new_business) {
    const letter = letterLine(row)
    if (letter) said.push(letter)
  }

  if (row?.score?.cell === 'confirmed') said.push('Owner’s cell confirmed')
  if (row?.score?.nameConfirmed) said.push('Owner’s name confirmed')
  else if (row?.score?.named) said.push('Owner’s name known')

  const share = row?.score?.share
  if (site !== 'own' && typeof share === 'number' && share >= 0.5) {
    said.push(`${Math.round(share * 100)}% of its trade have a website`)
  }
  if (row?.score?.storefront === false) said.push('No storefront address')

  const speed = Number(row?.audit_score)
  if (row?.audit_score !== null && row?.audit_score !== undefined && speed < 50) {
    said.push(`Slow site, speed ${speed} of 100`)
  }

  return said.slice(0, REASONS_MAX)
}
