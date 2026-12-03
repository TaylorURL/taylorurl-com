/**
 * Cron job: scores prospects' websites on a phone with PageSpeed Insights and moves them to
 * 'audited'. Retests 'audited' rows after STALE_AFTER_DAYS. Rows past 'audited' are never
 * rescored, because their score is what the email already quoted.
 */

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { mapWithLimit, runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'
import { measure, reading } from '../../lib/services/outreach/audit/PagespeedService.js'

const API_KEY = process.env.GOOGLE_PAGESPEED_API_KEY || ''

// Every site passes through here before sending, so this caps the day's sends too.
// Exported so checks build a full run from the same number.
export const BATCH = 12
// A report can take a minute, so 12 at 4 wide is about 3 of the job's 5 minutes.
const CONCURRENCY = 4
// Failed tries before a site is marked 'unreachable'.
const ATTEMPT_LIMIT = 3

// Readers can check the quoted score themselves, so it must not be months old.
const STALE_AFTER_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

export const config = { maxDuration: 300 }

// Raising the count sends the row to the back of the queue, so dead sites can't block it.
// A retest never marks a row 'unreachable': it keeps its old score.
export function afterFailure(prospect) {
  const attempts = (prospect.audit_attempts ?? 0) + 1
  if (prospect.again || attempts < ATTEMPT_LIMIT) return { audit_attempts: attempts }
  return {
    stage: 'unreachable',
    audit_attempts: attempts,
    skip_reason: `the site did not measure in ${attempts} attempts`,
  }
}

const QUEUE_COLUMNS = 'id, website, site_kind, audit_attempts'

async function firstReadings(db, room) {
  const { data, error } = await db
    .from('outreach_prospects')
    .select(QUEUE_COLUMNS)
    .eq('stage', 'enriched')
    .or('site_kind.is.null,site_kind.neq.social')
    .order('audit_attempts', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(room)
  if (error) throw new Error(error.message)
  return data
}

// Rows that used up their tries are skipped so dead sites don't take every run's spare room.
async function staleReadings(db, room, now) {
  const { data, error } = await db
    .from('outreach_prospects')
    .select(QUEUE_COLUMNS)
    .eq('stage', 'audited')
    .not('website', 'is', null)
    .lt('audit_at', new Date(now.getTime() - STALE_AFTER_DAYS * DAY_MS).toISOString())
    .lt('audit_attempts', ATTEMPT_LIMIT)
    .or('site_kind.is.null,site_kind.neq.social')
    .order('audit_at', { ascending: true })
    .limit(room)
  if (error) throw new Error(error.message)
  return data.map(row => ({ ...row, again: true }))
}

export async function work({ db, counts }) {
  if (!API_KEY) throw new Error('GOOGLE_PAGESPEED_API_KEY is not set')

  const now = new Date()

  // Retests only use the room left after first readings: a row with no score can't be sent.
  const waiting = await firstReadings(db, BATCH)
  const stale = waiting.length < BATCH ? await staleReadings(db, BATCH - waiting.length, now) : []
  const queue = [...waiting, ...stale]
  if (!queue.length) return { queue: 0, again: 0 }

  const failures = []
  const outcomes = await mapWithLimit(queue, CONCURRENCY, async prospect => {
    counts.examined += 1

    // Stops the row instead of letting it circle the queue. A retest is left as it is, since one
    // missing column is no reason to mark a scored business 'unreachable'.
    if (!prospect.website) {
      if (prospect.again) return null
      return {
        id: prospect.id,
        update: { stage: 'unreachable', site_kind: 'none', skip_reason: 'no website to measure' },
      }
    }

    try {
      const { scores, raw } = reading(await measure(prospect.website))
      return {
        id: prospect.id,
        again: prospect.again,
        update: {
          stage: 'audited',
          ...scores,
          // Resets the count, or past failures would leave the row only one try next time.
          audit_attempts: 0,
          audit_at: new Date().toISOString(),
          audit_raw: raw,
        },
      }
    } catch (cause) {
      failures.push(`${prospect.website}: ${cause.message}`)
      return { id: prospect.id, again: prospect.again, update: afterFailure(prospect) }
    }
  })

  let dropped = 0
  let refreshed = 0
  for (const outcome of outcomes) {
    if (!outcome) continue
    let write = db.from('outreach_prospects').update(outcome.update).eq('id', outcome.id)
    // The send job may claim a row mid-retest; only writing while it is still 'audited' keeps the
    // score matching what the email quoted.
    if (outcome.again) write = write.eq('stage', 'audited')
    const written = await write.select('id')
    if (written.error) throw new Error(written.error.message)
    if (!written.data.length) continue
    counts.changed += 1
    if (outcome.update.stage === 'unreachable') dropped += 1
    if (outcome.again) refreshed += 1
  }

  return {
    queue: queue.length,
    again: stale.length,
    refreshed,
    failed: failures.length,
    dropped,
    ...(failures.length ? { failures: failures.slice(0, 3) } : {}),
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({ request, response, job: 'audit', work })
}
