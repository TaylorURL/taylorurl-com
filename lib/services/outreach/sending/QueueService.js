// The send queue is computed on each read, never stored, so the sender and the console see the same order.
// Leads that beat a score have no audit_score, so they get their own read; a single score-ordered read cuts them off.

import { shapeOf } from '../../../utils/outreach/prospects/AddressUtility.js'
import { rowRuleOf } from '../../../utils/outreach/prospects/ExclusionUtility.js'
import { columnMissing, readAll, tableMissing } from '../../db/RowService.js'
import { FOLLOW_UP_LIMIT } from '../../../utils/outreach/sending/SendLimitUtility.js'
import { ASKED_SOURCE, rankOf, ranksAhead } from '../../../utils/outreach/sending/RankUtility.js'
import {
  CLOSES,
  OPENS,
  dayStartsAt,
  sendsOn,
} from '../../../utils/outreach/sending/ScheduleUtility.js'
import { YOUNG_REVIEW_CEILING } from '../../../utils/outreach/prospects/YouthUtility.js'
import { LAWSUIT_SOURCE } from '../../../utils/outreach/prospects/LawsuitUtility.js'
import { clockIn } from '../../../utils/time/ZoneUtility.js'

// Above the daily cap: address rules and dedupe drop rows after the read, and a short read looks like an empty queue.
const CANDIDATE_LIMIT = 400

// Separate from CANDIDATE_LIMIT so scored rows can never crowd out the priority leads; set to read that band whole.
const PRIORITY_LIMIT = 600

// A run lasts minutes at most, so a claim older than an hour is stranded.
const CLAIM_HOLDS_MS = 60 * 60 * 1000

// source, rating_count and business_status feed rankOf on both reads; a row missing them ranks on the wrong rung.
export const CANDIDATE_COLUMNS =
  'id, name, town, trade, website, email, audit_score, accessibility_score, ' +
  'best_practices_score, seo_score, audit_raw, site_kind, stage, unsub_token, variant_id, ' +
  'source, rating_count, business_status, case_name, case_number, case_court, case_filed_on, ' +
  // Letters on the triggered chains need fault_says, so leaving it out would hold those businesses.
  'chain, fault, fault_says, fault_at, fault_checked_at, ' +
  'preview_skipped_at'

/**
 * Whether a message may leave now, judged on Central time since functions run in UTC.
 * An open catch-up moves the opening forward; the close and closed days still apply.
 *
 * @param {Date} [now]
 * @param {{active: boolean}} [catchUp] The catch-up as `catchUpOf` read it.
 * @returns {{open: boolean, reason: string, hour: number, weekday: string}}
 */
export function sendWindow(now = new Date(), catchUp = null) {
  const { hour, minutes, weekday } = clockIn(now)

  if (!sendsOn(now)) {
    return {
      open: false,
      reason: `it is ${weekday} in Texas and messages go out Monday to Friday`,
      hour,
      weekday,
    }
  }
  if (catchUp?.active && minutes < CLOSES) return { open: true, reason: '', hour, weekday }
  if (minutes < OPENS || minutes >= CLOSES) {
    return {
      open: false,
      reason: `it is ${hour}:00 in Texas and messages go out between ${OPENS / 60}:00 and ${CLOSES / 60}:00`,
      hour,
      weekday,
    }
  }
  return { open: true, reason: '', hour, weekday }
}

/** The stage a prospect returns to when not in flight, so a failed send is offered again next run. */
export const homeStage = prospect =>
  prospect.site_kind === 'social' ||
  prospect.audit_score === null ||
  prospect.audit_score === undefined
    ? 'enriched'
    : 'audited'

// The rankOf ladder written as a database filter. It is wider than the ranking on purpose:
// an extra row costs one slot, while a priority row never read is lost without a trace.
const AHEAD_OF_SCORE_FILTER = [
  'site_kind.eq.social',
  `source.eq.${ASKED_SOURCE}`,
  `source.eq.${LAWSUIT_SOURCE}`,
  `rating_count.lt.${YOUNG_REVIEW_CEILING}`,
].join(',')

// Any unwritten-to prospect with an address. The letter quotes no reading, so nothing else is needed.
// Shared by both reads so their conditions cannot drift apart.
const eligible = db =>
  db
    .from('outreach_prospects')
    .select(CANDIDATE_COLUMNS)
    .in('stage', ['enriched', 'audited', 'queued', 'unreachable'])
    .not('email', 'is', null)
    .is('contacted_at', null)

/**
 * Eligible prospects from two reads (priority leads, then scored rows worst first), merged and deduped by id.
 * Priority rows sort newest first because a business that asked goes stale; the other rungs do not.
 */
export async function candidates(db) {
  const [ahead, scored] = await Promise.all([
    eligible(db)
      .or(AHEAD_OF_SCORE_FILTER)
      .order('created_at', { ascending: false })
      .limit(PRIORITY_LIMIT),
    eligible(db)
      .order('audit_score', { ascending: true, nullsFirst: false })
      .limit(CANDIDATE_LIMIT),
  ])
  if (ahead.error) throw new Error(ahead.error.message)
  if (scored.error) throw new Error(scored.error.message)

  const priority = ahead.data ?? []
  // A full priority read means the limit, not the table, ended it, so priority leads may be missing.
  if (priority.length >= PRIORITY_LIMIT) {
    console.warn(
      'outreach queue: the priority read came back full at %d rows, %d of them ranking ahead of every score; leads that belong at the head of the queue may be sitting behind it',
      priority.length,
      priority.filter(ranksAhead).length
    )
  }

  const seen = new Set()
  const merged = []
  for (const row of priority.concat(scored.data ?? [])) {
    if (seen.has(row.id)) continue
    seen.add(row.id)
    merged.push(row)
  }
  return merged
}

/** What a stored variant row carries. */
export const VARIANT_COLUMNS = 'id, status, weight, updated_at'

/**
 * Console settings per variant, laid over the registry. A missing table returns [] so the code defaults
 * stand; any other error throws.
 */
export async function variantSettings(db) {
  const { data, error } = await db.from('outreach_variants').select(VARIANT_COLUMNS)
  if (error && tableMissing(error)) return []
  if (error) throw new Error(error.message)
  return data ?? []
}

// PostgREST sends `in` lists in the URL, and a long one fails with a bare 400 Bad Request.
// 200 ids stays well under the URL limit.
const IN_FILTER_BATCH = 200

// Runs the reads one after another: firing them all at once starves the connection pool.
async function inRuns(values, read) {
  const rows = []
  for (let at = 0; at < values.length; at += IN_FILTER_BATCH) {
    const { data, error } = await read(values.slice(at, at + IN_FILTER_BATCH))
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
  }
  return rows
}

/**
 * Addresses among `emails` already sent a letter. The prospect row alone misses duplicate listings that
 * share one mailbox across runs. Stored addresses are lowercase.
 *
 * @param {object} db A service-role client.
 * @param {string[]} emails The addresses about to be written to, lowercased.
 * @returns {Promise<Set<string>>}
 */
export async function writtenTo(db, emails) {
  if (!emails.length) return new Set()
  const rows = await inRuns(emails, run =>
    db
      .from('outreach_messages')
      .select('to_address')
      .eq('direction', 'outbound')
      .eq('status', 'sent')
      .in('to_address', run)
  )
  return new Set(rows.map(row => String(row.to_address).toLowerCase()))
}

/** Every address held off outreach, out of the ones about to be written to. */
export async function suppressed(db, emails) {
  if (!emails.length) return new Set()
  const rows = await inRuns(emails, run => db.from('suppression').select('email').in('email', run))
  return new Set(rows.map(row => String(row.email).toLowerCase()))
}

/**
 * The cold chain a business enters here: 'lawsuit' for a lawsuit-sourced row, otherwise null.
 * No cold intro starts here, because the draft preview is always the first letter.
 */
export function coldChainOf(row) {
  if (row?.source === LAWSUIT_SOURCE) return 'lawsuit'
  return null
}

/** The drafted or sent outbound message per prospect; failed sends are left out so they get retried. */
export async function existingMessages(db, prospectIds) {
  if (!prospectIds.length) return new Map()
  const rows = await inRuns(prospectIds, run =>
    db
      .from('outreach_messages')
      .select(
        'id, prospect_id, subject, body_text, body_html, from_address, to_address, status, variant_id, created_at, sent_at'
      )
      .eq('direction', 'outbound')
      .in('prospect_id', run)
      .in('status', ['drafted', 'sent'])
      .order('created_at', { ascending: true })
  )

  const held = new Map()
  for (const row of rows) {
    if (!held.has(row.prospect_id)) held.set(row.prospect_id, row)
  }
  return held
}

/**
 * Messages sent since midnight, which the daily cap counts. Follow-ups fall outside the cap.
 *
 * @param {object} db A service-role client.
 * @param {{firstOnly?: boolean, except?: Set<string>|null}} [what] firstOnly counts first letters only;
 *   except names prospects (catch-up letters) not counted.
 */
export async function sentToday(db, { firstOnly = false, except = null } = {}) {
  const sent = columns => {
    let query = db
      .from('outreach_messages')
      .select(...columns)
      .eq('direction', 'outbound')
      .eq('status', 'sent')
      .gte('sent_at', dayStartsAt())
    if (firstOnly) query = query.or('step.is.null,step.eq.1')
    return query
  }
  if (except?.size) {
    const { rows } = await readAll(() => sent(['prospect_id', { count: 'exact' }]).order('id'))
    return rows.filter(row => !except.has(row.prospect_id)).length
  }
  const { count, error } = await sent(['id', { count: 'exact', head: true }])
  if (error) throw new Error(error.message)
  return count ?? 0
}

/** What a business due a follow-up carries: the candidate's columns and the chain's. */
export const FOLLOW_UP_COLUMNS =
  `${CANDIDATE_COLUMNS}, step, next_due_at, contacted_at, ` +
  // Read by steps that call rather than write. A call is logged in outreach_calls, never on the
  // business, so the log is embedded and flattened to `called_at` by `withLastCall` below.
  'call_due_at, call_due_chain, outreach_calls(called_at)'

/** The embedded call log flattened to the single `called_at` that `callOwed` reads: the newest call, or null. */
function withLastCall(rows) {
  return rows.map(({ outreach_calls: calls, ...row }) => ({
    ...row,
    called_at:
      (calls ?? [])
        .map(call => call?.called_at)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null,
  }))
}

/** Whether the chain columns exist; false skips the chain without stopping the run, other errors throw. */
export async function followUpColumns(db) {
  const { error } = await db.from('outreach_prospects').select('step, next_due_at').limit(1)
  if (!error) return true
  if (columnMissing(error)) return false
  throw new Error(error.message)
}

/** Businesses owed a follow-up now, longest waiting first. Replies, opt-outs and chain ends clear next_due_at. */
export async function dueFollowUps(db, now = new Date(), limit = FOLLOW_UP_LIMIT) {
  const { data, error } = await db
    .from('outreach_prospects')
    .select(FOLLOW_UP_COLUMNS)
    .eq('stage', 'contacted')
    .not('email', 'is', null)
    .not('next_due_at', 'is', null)
    .lte('next_due_at', now.toISOString())
    .order('next_due_at', { ascending: true })
    .limit(limit)
  if (error) throw new Error(error.message)
  return withLastCall(data ?? [])
}

/** Every business owed a follow-up by `cutoff`, read whole with no limit, for the catch-up. */
export async function chainDueBy(db, cutoff) {
  const { rows } = await readAll(() =>
    db
      .from('outreach_prospects')
      .select(FOLLOW_UP_COLUMNS, { count: 'exact' })
      .eq('stage', 'contacted')
      .not('email', 'is', null)
      .not('next_due_at', 'is', null)
      .lte('next_due_at', cutoff.toISOString())
      .order('next_due_at', { ascending: true })
      .order('id')
  )
  return withLastCall(rows)
}

/** The first letter sent to each business, which follow-ups thread under. */
export async function firstMessages(db, prospectIds) {
  if (!prospectIds.length) return new Map()
  const rows = await inRuns(prospectIds, run =>
    db
      .from('outreach_messages')
      .select('id, prospect_id, subject, from_address, provider_id, sent_at')
      .eq('direction', 'outbound')
      .eq('status', 'sent')
      .in('prospect_id', run)
      .order('sent_at', { ascending: true })
  )
  const first = new Map()
  for (const row of rows) {
    if (!first.has(row.prospect_id)) first.set(row.prospect_id, row)
  }
  return first
}

/**
 * The prospects a run may write to, in send order: reviewed drafts first, then `rankOf`.
 * A 'queued' claim is released only after CLAIM_HOLDS_MS, so overlapping runs never send the same prospect.
 */
export function queueFor({
  candidates,
  held,
  messages,
  sending,
  written = new Set(),
  at = Date.now(),
}) {
  const claimedBefore = at - CLAIM_HOLDS_MS

  const queue = candidates.filter(prospect => {
    const address = String(prospect.email ?? '').toLowerCase()
    if (held.has(address)) return false

    // Duplicate listings share one mailbox, so the row alone cannot tell it was already written to.
    if (written.has(address)) return false

    // Mirrors the sender's offline address checks so the console never shows a row the sender would refuse.
    if (shapeOf(address)) return false

    // Same exclusion rules as the enricher, for rows audited before a rule existed.
    if (rowRuleOf(prospect)) return false

    const existing = messages.get(prospect.id)

    if (prospect.stage === 'queued') {
      if (!sending || existing?.status !== 'drafted') return false
      return new Date(existing.created_at).getTime() < claimedBefore
    }

    if (!existing) return true
    // A draft is picked up only by a run that can send it.
    return existing.status === 'drafted' && sending
  })

  // Drafts sort first so the letter that was reviewed is the one that goes out.
  queue.sort((first, second) => {
    const drafted = Number(messages.has(second.id)) - Number(messages.has(first.id))
    if (drafted) return drafted
    return rankOf(first) - rankOf(second)
  })

  // One message per address within the batch, after the sort so the best-ranked row survives.
  // `written` covers earlier runs; this covers the current batch.
  const seen = new Set()
  return queue.filter(prospect => {
    const address = String(prospect.email ?? '').toLowerCase()
    if (seen.has(address)) return false
    seen.add(address)
    return true
  })
}
