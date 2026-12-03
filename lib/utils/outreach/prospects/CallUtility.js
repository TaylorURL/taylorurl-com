/**
 * Call list rules shared by the endpoint and the console page: who may be rung, outcomes, and the daily goal.
 * Imported into the browser bundle, so keep it to strings and pure functions (no database, network or date formatting).
 */

import { isOperating } from './YouthUtility.js'
import { callOwed } from '../sending/DeskStepUtility.js'
import { BOOKING_HOSTS, PORTAL_HOSTS, hostOf, platformOf } from './PlatformUtility.js'
import { COMPETITOR_REASON, isCompetitor } from './CompetitorUtility.js'

/** `unsubscribed` means no contact of any kind, not just no email; never ring those. */
export const PAST_CALLING = Object.freeze(['unsubscribed', 'skipped', 'replied'])

/** Must match `MIRROR_SOURCE` in lib/services/new-business/MirrorService.js, which can't be imported into the browser bundle. */
export const NEW_BUSINESS_SOURCE = 'new-business'

export function isNewBusiness(prospect) {
  return prospect?.source === NEW_BUSINESS_SOURCE
}

/**
 * @param {object} prospect A row of `outreach_prospects`.
 * @returns {string|null} What keeps it off, or null if nothing does.
 */
export function uncallableReason(prospect) {
  if (!prospect) return 'there is no business here'
  if (!String(prospect.phone ?? '').trim()) return 'the listing carries no phone number'
  // A business with its own site gets email instead, unless an email sequence asks for a call or the company is new
  // (the founder answers, and a month-old site's inbox is rarely read).
  if (
    prospect.site_kind !== 'none' &&
    prospect.site_kind !== 'social' &&
    !isNewBusiness(prospect) &&
    !callOwed(prospect)
  ) {
    return 'the business has a site of its own, so the sender can write to it'
  }
  if (!isOperating(prospect)) return 'Google says the business is closed'
  if (isCompetitor(prospect)) return COMPETITOR_REASON
  if (PAST_CALLING.includes(prospect.stage)) {
    return prospect.stage === 'unsubscribed'
      ? 'the business asked for no further contact'
      : `the business is at the ${prospect.stage} stage`
  }
  return null
}

export function isCallable(prospect) {
  return uncallableReason(prospect) === null
}

const NEVER_RUNG = Object.freeze(['unsubscribed', 'skipped'])

/**
 * The minimum for ringing anyone: a phone number, open, not a competitor, not unsubscribed or skipped.
 * Looser than `isCallable` so businesses that engaged with email (and their call backs) can still be rung.
 */
export function isRingable(prospect) {
  if (!prospect || !String(prospect.phone ?? '').trim()) return false
  if (!isOperating(prospect)) return false
  if (isCompetitor(prospect)) return false
  return !NEVER_RUNG.includes(prospect.stage)
}

/** A `tel:` href with only digits and `+`: some dialers refuse brackets and spaces. */
export function dialHref(phone) {
  const digits = String(phone ?? '').replace(/[^\d+]/g, '')
  return digits ? `tel:${digits}` : null
}

/** Added to both sides of the review ratio so tiny counts don't swing it. Must match the database ranking's value. */
const REVIEW_PRIOR = 10

const BUSY_FLOOR = 1.75
const QUIET_CEILING = 0.5

/**
 * Google omits the count instead of sending 0, so a status with no count means 0 and no status means unknown (null).
 * @param {object} prospect A row carrying `rating_count` and `business_status`.
 * @returns {number|null}
 */
export function reviewsOf(prospect) {
  const count = prospect?.rating_count
  if (count === null || count === undefined) return prospect?.business_status ? 0 : null
  return typeof count === 'number' && Number.isFinite(count) ? count : null
}

/**
 * Review count against the trade's median, both smoothed by REVIEW_PRIOR.
 * @param {object} prospect A row carrying `rating_count` and `business_status`.
 * @param {number|null} median The middle review count for the same trade, or
 *   null where the trade has too few listings to say.
 * @returns {number|null} The ratio, or null where either end is unread.
 */
export function pullOf(prospect, median) {
  const count = reviewsOf(prospect)
  if (count === null) return null
  if (typeof median !== 'number' || !Number.isFinite(median) || median <= 0) return null
  return (count + REVIEW_PRIOR) / (median + REVIEW_PRIOR)
}

/** Returns `busy`, `steady`, `quiet` or `unread`. */
export function pullBand(prospect, median) {
  const pull = pullOf(prospect, median)
  if (pull === null) return 'unread'
  if (pull >= BUSY_FLOOR) return 'busy'
  if (pull <= QUIET_CEILING) return 'quiet'
  return 'steady'
}

/**
 * Returns `booking`, `social`, `portal` or `none`.
 * @param {object} prospect A row carrying `site_kind` and `website`.
 */
export function presenceOf(prospect) {
  if (prospect?.site_kind === 'none') return 'none'
  const root = platformOf(hostOf(prospect?.website))
  if (!root) return 'none'
  if (BOOKING_HOSTS.includes(root)) return 'booking'
  if (PORTAL_HOSTS.includes(root)) return 'portal'
  return 'social'
}

/**
 * Unoffered outcomes stay because old calls carry them and the column constraint allows them.
 * `ends` drops the business from the list, `keeps` carries a call-back time, and `asks` means the caller records interest.
 */
export const CALL_OUTCOMES = Object.freeze(
  [
    { id: 'spoke', label: 'Owner Answered', asks: true, pickedUp: true, offered: true },
    {
      id: 'gatekeeper',
      label: 'Front Desk',
      keeps: true,
      pickedUp: true,
      frontDesk: true,
      offered: true,
    },
    { id: 'no_answer', label: 'No Answer', offered: true },
    { id: 'voicemail', label: 'Voicemail', offered: true },
    {
      id: 'callback',
      label: 'Call Back',
      keeps: true,
      interest: true,
      pickedUp: true,
      offered: true,
    },
    {
      id: 'pipeline',
      label: 'Pipeline',
      keeps: true,
      ends: true,
      interest: true,
      pickedUp: true,
      pipeline: true,
      offered: true,
    },
    {
      id: 'not_interested',
      label: 'Not Interested',
      ends: true,
      interest: false,
      pickedUp: true,
      offered: true,
    },
    { id: 'wrong_number', label: 'Bad Number', ends: true, offered: true },
    { id: 'audit_booked', label: 'Audit Booked', keeps: true, interest: true, pickedUp: true },
    { id: 'booked', label: 'Booked', ends: true, interest: true, pickedUp: true },
    { id: 'bad_lead', label: 'Bad Lead', ends: true },
  ].map(Object.freeze)
)

export const FRONT_DESK = 'gatekeeper'

export const OUTCOME_IDS = Object.freeze(CALL_OUTCOMES.map(outcome => outcome.id))

export const OFFERED_OUTCOMES = Object.freeze(
  CALL_OUTCOMES.filter(outcome => outcome.offered).map(outcome => outcome.id)
)

export function outcomeOf(id) {
  return CALL_OUTCOMES.find(outcome => outcome.id === id) ?? null
}

export function outcomeEnds(id) {
  return Boolean(outcomeOf(id)?.ends)
}

export function outcomeTakesCallback(id) {
  return Boolean(outcomeOf(id)?.keeps)
}

export function outcomeFilesPipeline(id) {
  return Boolean(outcomeOf(id)?.pipeline)
}

export function outcomeAsksOwner(id) {
  return Boolean(outcomeOf(id)?.frontDesk)
}

/**
 * Returns true, false, or null when nobody who could buy was reached (a number that rang out is not a no).
 * @param {string} outcome What the call came to.
 * @param {boolean|null} [answered] What the caller said, where the outcome asks.
 */
export function interestIn(outcome, answered = null) {
  const held = outcomeOf(outcome)
  if (!held) return null
  if (!held.asks) return held.interest ?? null
  return typeof answered === 'boolean' ? answered : null
}

/** A lead when someone who could buy was reached and didn't say no; unrecorded interest still counts. */
export function callMakesLead(outcome, answered = null) {
  const held = outcomeOf(outcome)
  if (!held) return false
  const reached = Boolean(held.asks) || typeof held.interest === 'boolean'
  return reached && interestIn(outcome, answered) !== false
}

/** A day: the shortest gap that reaches a different shift. */
export const CALLBACK_DEFAULT_HOURS = 24

export function callbackIn(hours, now = new Date()) {
  return new Date(now.getTime() + hours * 3_600_000)
}

export const PIPELINE_DEFAULT_HOURS = 168

export function defaultCallbackAt(now = new Date(), outcome = null) {
  return callbackIn(
    outcomeFilesPipeline(outcome) ? PIPELINE_DEFAULT_HOURS : CALLBACK_DEFAULT_HOURS,
    now
  )
}

export const CALLBACK_LENGTHS = Object.freeze(
  [
    { hours: 2, label: 'In Two Hours' },
    { hours: 24, label: 'Tomorrow' },
    { hours: 72, label: 'In Three Days' },
    { hours: 168, label: 'Next Week' },
    { hours: 336, label: 'In Two Weeks' },
  ].map(Object.freeze)
)

export const PIPELINE_LENGTHS = Object.freeze(
  [
    { hours: 168, label: 'Next Week' },
    { hours: 336, label: 'In Two Weeks' },
    { hours: 720, label: 'In a Month' },
    { hours: 2160, label: 'In Three Months' },
  ].map(Object.freeze)
)

/**
 * Builds the endpoint's request body. Only `keeps` outcomes get `callback_at`, and only Front
 * Desk gets the owner fields.
 * @param {CallAnswer} answered
 * @returns {CallBody}
 * @typedef {object} CallAnswer
 * @property {string} id
 * @property {string} outcome
 * @property {number|null} [hours]
 * @property {string|null} [at]
 * @property {string} [note]
 * @property {string} [ownerName]
 * @property {string} [ownerPhone]
 * @typedef {object} CallBody
 * @property {string} id
 * @property {string} outcome
 * @property {string|null} note
 * @property {string|null} callback_at
 * @property {string|null} [owner_name]
 * @property {string|null} [owner_phone]
 */
export function callBody({
  id,
  outcome,
  hours = null,
  at = null,
  note = '',
  ownerName = '',
  ownerPhone = '',
}) {
  const text = String(note ?? '').trim()
  const keeps = outcomeTakesCallback(outcome)
  const when = keeps && at ? new Date(at) : keeps && hours ? callbackIn(hours) : null
  const body = {
    id,
    outcome,
    note: text || null,
    callback_at: when && !Number.isNaN(when.getTime()) ? when.toISOString() : null,
  }
  if (outcomeAsksOwner(outcome)) {
    body.owner_name = String(ownerName ?? '').trim() || null
    body.owner_phone = String(ownerPhone ?? '').trim() || null
  }
  return body
}

/** Per day in Central time. */
export const DAILY_CALL_GOAL = 50

/**
 * @param {number} made Calls recorded today.
 * @param {number} [goal]
 */
export function dayLine(made, goal = DAILY_CALL_GOAL) {
  const count = Math.max(0, Math.round(Number(made) || 0))
  return `${count} of ${goal} ${goal === 1 ? 'call' : 'calls'} today`
}

/** Percent of the goal, capped at 100. */
export function dayShare(made, goal = DAILY_CALL_GOAL) {
  if (!goal) return 0
  return Math.min(100, Math.max(0, (Number(made) || 0) / goal) * 100)
}

/**
 * @param {string|null} phone The number as it is written.
 * @param {string|null} [name] The owner's name.
 * @param {string|null} [label] What `ownerLabel` says about the owner.
 */
export function numberLine(phone, name, label = null) {
  return [phone, name, label]
    .map(part => String(part ?? '').trim())
    .filter(Boolean)
    .join(' · ')
}

/**
 * Owner's number first, then the main line, then other listings' numbers.
 * @param {{phone?: string|null, owner_phone?: string|null, owner_name?: string|null,
 *   other_numbers?: string[]|null}} row
 * @returns {Array<{phone: string, label: string|null, said: string, dial: string|null}>}
 */
export function phoneLines(row) {
  const name = String(row?.owner_name ?? '').trim() || null
  const lines = []
  if (row?.owner_phone) lines.push({ phone: row.owner_phone, label: name ?? 'Owner' })
  if (row?.phone) lines.push({ phone: row.phone, label: row?.owner_phone ? 'Main line' : name })
  for (const other of row?.other_numbers ?? []) lines.push({ phone: other, label: 'Other line' })
  return lines.map(line => ({
    ...line,
    said: numberLine(line.phone, line.label),
    dial: dialHref(line.phone),
  }))
}

/**
 * Confirmed means two independent sources agree.
 * @param {{owner_phone?: string|null, owner_phone_confirmed?: boolean,
 *   owner_name?: string|null, owner_name_confirmed?: boolean}} row `owner_phone` is never the main line.
 * @returns {string|null}
 */
export function ownerLabel(row) {
  if (String(row?.owner_phone ?? '').trim()) {
    return `Owner’s cell · ${row.owner_phone_confirmed === true ? 'confirmed' : 'unconfirmed'}`
  }
  if (String(row?.owner_name ?? '').trim() && row?.owner_name_confirmed === true) {
    return 'Owner’s name · confirmed'
  }
  return null
}

/**
 * @param {{owner: number, need: number, budget: number}|null} score
 * @returns {string|null}
 */
export function scoreWords(score) {
  if (!score) return null
  return `Owner ${score.owner} · Need ${score.need} · Budget ${score.budget}`
}
