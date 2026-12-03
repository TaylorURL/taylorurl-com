// A one-off catch-up after the mailbox refused logins: held letters go out without the day's cap until
// catch_up_until, or until the next refused send closes it. The Pi preview pipeline reads the same columns.

import { readAll } from '../../db/RowService.js'
import { dayIn } from '../../../utils/time/ZoneUtility.js'

const NONE = Object.freeze({ active: false, today: false })

const instantOf = value => {
  const parsed = value ? Date.parse(value) : Number.NaN
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * The catch-up from the settings row at one moment. `active`: limits are lifted now.
 * `today`: held letters stay out of the opening day's count, even if the catch-up closed early.
 * @param {object} settings The `outreach_settings` row.
 * @param {Date} [now]
 * @returns {{active: boolean, today: boolean, from?: string, until?: string, heldSince?: string}}
 */
export function catchUpOf(settings, now = new Date()) {
  const from = instantOf(settings?.catch_up_from)
  const until = instantOf(settings?.catch_up_until)
  const since = instantOf(settings?.catch_up_held_since)
  if (from === null || until === null || since === null || since >= from) return NONE
  const moment = now.getTime()
  return {
    active: moment >= from && moment < until,
    today: moment >= from && dayIn(new Date(from)) === dayIn(now),
    from: new Date(from).toISOString(),
    until: new Date(until).toISOString(),
    heldSince: new Date(since).toISOString(),
  }
}

/**
 * Prospects whose letters were held: rows written between heldSince and the catch-up opening.
 * Step 1 is a first letter, 2 and up a follow-up; previews count while unsent when the catch-up opened.
 * @param {object} db A service-role client.
 * @param {{from: string, heldSince: string}} catchUp
 * @returns {Promise<{firstLetters: Set<string>, followUps: Map<string, Set<number>>, prospects: Set<string>}>}
 */
export async function heldOf(db, catchUp) {
  const [messages, previews] = await Promise.all([
    readAll(() =>
      db
        .from('outreach_messages')
        .select('prospect_id, step', { count: 'exact' })
        .eq('direction', 'outbound')
        .gte('created_at', catchUp.heldSince)
        .lt('created_at', catchUp.from)
        .order('id')
    ),
    readAll(() =>
      db
        .from('preview_sites')
        .select('prospect_id')
        .not('prospect_id', 'is', null)
        .lt('created_at', catchUp.from)
        .or(`sent_at.is.null,sent_at.gte.${catchUp.from}`)
        .order('id')
    ),
  ])

  const firstLetters = new Set()
  const followUps = new Map()
  const prospects = new Set()
  for (const row of messages.rows) {
    if (!row.prospect_id) continue
    prospects.add(row.prospect_id)
    if (row.step === 1) firstLetters.add(row.prospect_id)
    else if (row.step >= 2) {
      if (!followUps.has(row.prospect_id)) followUps.set(row.prospect_id, new Set())
      followUps.get(row.prospect_id).add(row.step)
    }
  }
  for (const row of previews.rows) prospects.add(row.prospect_id)
  return { firstLetters, followUps, prospects }
}

/**
 * Whether a business is owed a held follow-up: due before the catch-up opened, or a failed row exists for
 * the owed step, since each failure pushed its due date a day later.
 * @param {{id: string, step?: number|null, next_due_at?: string|null}} prospect
 * @param {{followUps: Map<string, Set<number>>}} held
 * @param {{from: string}} catchUp
 * @returns {boolean}
 */
export function owedBefore(prospect, held, catchUp) {
  if (!prospect?.next_due_at) return false
  if (Date.parse(prospect.next_due_at) < Date.parse(catchUp.from)) return true
  return held.followUps.get(prospect.id)?.has((prospect.step ?? 1) + 1) ?? false
}

/**
 * First letters for one run: every held letter in the queue, then the day's allowance. With no backlog,
 * just the head of the queue.
 * @param {object[]} queue What `queueFor` answered, in order.
 * @param {number} allowance The day's own letters this run may carry.
 * @param {{firstLetters: Set<string>}|null} backlog The held letters, while open.
 * @returns {{back: object[], run: object[]}}
 */
export function firstLettersFor(queue, allowance, backlog) {
  const back = backlog ? queue.filter(prospect => backlog.firstLetters.has(prospect.id)) : []
  const fresh = backlog ? queue.filter(prospect => !backlog.firstLetters.has(prospect.id)) : queue
  return { back, run: back.concat(fresh.slice(0, Math.max(allowance, 0))) }
}

/**
 * Follow-ups for one run during a catch-up: every held one, then the day's own that are due, up to limit.
 * @param {object[]} chain Businesses on the chain, longest waiting first.
 * @param {{followUps: Map<string, Set<number>>}} backlog
 * @param {{from: string}} catchUp
 * @param {Date} now
 * @param {number} limit The normal read limit for the day's own.
 * @returns {{back: object[], rest: object[]}}
 */
export function followUpsFor(chain, backlog, catchUp, now, limit) {
  const back = chain.filter(prospect => owedBefore(prospect, backlog, catchUp))
  const owed = new Set(back.map(prospect => prospect.id))
  const rest = chain
    .filter(prospect => !owed.has(prospect.id))
    .filter(prospect => Date.parse(prospect.next_due_at) <= now.getTime())
    .slice(0, limit)
  return { back, rest }
}

/**
 * Closes the catch-up now, on the first refused send. Only moves the end earlier, so with two refusals
 * the first reason stays. Logs on failure.
 * @param {object} db A service-role client.
 * @param {string} reason What the server said.
 * @param {Date} [now]
 */
export async function endCatchUp(db, reason, now = new Date()) {
  const at = now.toISOString()
  const { error } = await db
    .from('outreach_settings')
    .update({
      catch_up_until: at,
      catch_up_stopped: `${at}: ${String(reason ?? 'the mail server refused a send')}`.slice(
        0,
        500
      ),
    })
    .eq('id', 1)
    .gt('catch_up_until', at)
  if (error) console.error('outreach catch-up: could not close it: %s', error.message)
}
