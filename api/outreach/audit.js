/**
 * Measures how a prospect's website performs on a phone.
 *
 * What it does: takes a batch of prospects at stage 'enriched' and runs each
 * one's site through the PageSpeed Insights API on the mobile strategy. One
 * report scores four categories, and asking for all four costs the same single
 * request as asking for one. Each comes back as a fraction and is stored as a
 * whole number out of 100, next to the headline metrics and the largest savings
 * the report names.
 *
 * Performance is the figure the outreach message is about and the one the
 * console, the send order and the opportunity bands are built on, so it keeps
 * the audit_score column to itself. Accessibility, best practices and SEO take
 * columns beside it. All four are stored whatever they say; which of them a
 * message shows is the message's own decision.
 *
 * A prospect whose listed website is a platform profile is never measured, and
 * the queue passes over it rather than taking it and putting it back. A
 * reading of a Facebook page is a reading of Facebook, and the number it
 * returns says nothing about the business the message would go to. Those rows
 * leave stage 'enriched' by being sent to, not by being measured.
 *
 * A measurement that fails leaves the row where it is and raises its
 * audit_attempts, and the queue takes the least-attempted rows first, so a
 * site that was down for a minute is tried again from the back of the line
 * rather than the front. After ATTEMPT_LIMIT refusals the row stops at
 * 'unreachable' with the count in skip_reason. Without both halves of that,
 * five permanently broken sites at the head of the queue hold up every
 * prospect behind them for good.
 *
 * What it reads: GOOGLE_PAGESPEED_API_KEY, and `outreach_prospects` at stage
 * 'enriched' that carry a site of their own.
 *
 * What it writes: the same rows. A reading sets audit_score, the three category
 * scores beside it, audit_at, a trimmed audit_raw and stage 'audited'. A
 * category the report answers nothing for is left null rather than written as a
 * zero, since absent and nought are different readings.
 *
 * What stops it: an empty queue or a missing API key. A slow report does not,
 * since only a few are measured at a time and each carries its own timeout.
 */

import { mapWithLimit, runJob } from '../../lib/outreach/runtime.js'
import { measure, reading } from '../../lib/outreach/pagespeed.js'

const API_KEY = process.env.GOOGLE_PAGESPEED_API_KEY || ''

/** Prospects one run measures. */
const BATCH = 5
/** Reports running at once, which is well inside the API's per-minute allowance. */
const CONCURRENCY = 2
/** Refusals a site is given before it stops being asked. */
const ATTEMPT_LIMIT = 3

export const config = { maxDuration: 300 }

/**
 * What a row becomes when a report on it fails.
 *
 * The count is what the queue orders by, so raising it moves the row behind
 * everything with a fairer claim on the next run. A site that refuses often
 * enough stops being asked, since the alternative is a handful of dead sites
 * holding the front of the queue against everything behind them.
 */
export function afterFailure(prospect) {
  const attempts = (prospect.audit_attempts ?? 0) + 1
  if (attempts < ATTEMPT_LIMIT) return { audit_attempts: attempts }
  return {
    stage: 'unreachable',
    audit_attempts: attempts,
    skip_reason: `the site did not measure in ${attempts} attempts`,
  }
}

async function work({ db, counts }) {
  if (!API_KEY) throw new Error('GOOGLE_PAGESPEED_API_KEY is not set')

  const { data: queue, error } = await db
    .from('outreach_prospects')
    .select('id, website, site_kind, audit_attempts')
    .eq('stage', 'enriched')
    .or('site_kind.is.null,site_kind.neq.social')
    .order('audit_attempts', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(BATCH)
  if (error) throw new Error(error.message)
  if (!queue.length) return { queue: 0 }

  const failures = []
  const outcomes = await mapWithLimit(queue, CONCURRENCY, async prospect => {
    counts.examined += 1

    // An enriched prospect has a website of its own by construction, since
    // that is where its address was read from. A row that reached here without
    // one has nothing left to measure, so it stops rather than circling the
    // queue.
    if (!prospect.website) {
      return {
        id: prospect.id,
        update: { stage: 'unreachable', site_kind: 'none', skip_reason: 'no website to measure' },
      }
    }

    try {
      const { scores, raw } = reading(await measure(prospect.website))
      return {
        id: prospect.id,
        update: {
          stage: 'audited',
          ...scores,
          audit_at: new Date().toISOString(),
          audit_raw: raw,
        },
      }
    } catch (cause) {
      failures.push(`${prospect.website}: ${cause.message}`)
      return { id: prospect.id, update: afterFailure(prospect) }
    }
  })

  let dropped = 0
  for (const outcome of outcomes) {
    if (!outcome) continue
    const written = await db.from('outreach_prospects').update(outcome.update).eq('id', outcome.id)
    if (written.error) throw new Error(written.error.message)
    counts.changed += 1
    if (outcome.update.stage === 'unreachable') dropped += 1
  }

  return {
    queue: queue.length,
    failed: failures.length,
    dropped,
    ...(failures.length ? { failures: failures.slice(0, 3) } : {}),
  }
}

export default async function handler(request, response) {
  await runJob({ request, response, job: 'audit', work })
}
