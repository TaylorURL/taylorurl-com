/**
 * Puts unchained, ready businesses on the first trigger chain that matches them.
 * Matching rules live in TriggerService.js; obeys the sourcing switch, since a trigger picks who is written to next.
 */

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'
import { readAll } from '../../lib/services/db/RowService.js'
import {
  TRIGGER_BATCH,
  TRIGGER_COLUMNS,
  firstMatches,
  movable,
  patchFor,
  triggersFor,
} from '../../lib/services/outreach/TriggerService.js'

export const config = { maxDuration: 300 }

/** Sweep budget, kept under maxDuration so the writes still have time. */
const SWEEP_BUDGET_MS = 230_000

/**
 * `work` raced against `ms`. A trigger that fetches a page per business is bounded by nothing the
 * run controls, so without this one slow sweep runs past maxDuration and the whole invocation is
 * killed with the run row still open: the job records a start and never a finish.
 */
async function within(ms, what, work) {
  let timer = null
  try {
    return await Promise.race([
      work(),
      new Promise((_, refuse) => {
        timer = setTimeout(() => refuse(new Error(`${what} ran past its share of the run`)), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({
    request,
    response,
    job: 'triggers',
    work: async ({ db, settings, counts }) => {
      if (!settings.sourcing_enabled) {
        return { note: 'sourcing is switched off, so no business was put on a chain' }
      }

      const { rows } = await readAll(
        () =>
          db
            .from('outreach_prospects')
            .select(TRIGGER_COLUMNS)
            .is('chain', null)
            .is('contacted_at', null)
            .in('stage', ['enriched', 'audited', 'queued'])
            .order('updated_at', { ascending: true }),
        { max: TRIGGER_BATCH }
      )

      // movable() re-checks rules the query can't express cleanly.
      const offered = rows.filter(movable)
      counts.examined = offered.length
      if (!offered.length) {
        return { note: 'no business was ready to be put on a chain' }
      }

      const began = Date.now()
      const swept = []
      const notes = []
      for (const trigger of triggersFor(async () => offered, { budgetMs: SWEEP_BUDGET_MS })) {
        const left = SWEEP_BUDGET_MS - (Date.now() - began)
        if (left <= 0) {
          notes.push(`${trigger.chain} was not reached before the run ran out of time`)
          continue
        }
        try {
          const found = await within(Math.min(trigger.budgetMs, left), trigger.chain, () =>
            trigger.source.find({ now: new Date() })
          )
          swept.push({ chain: trigger.chain, found })
          notes.push(`${trigger.chain} matched ${found.length}`)
        } catch (cause) {
          // One failing or overrunning trigger must not stop the others, or take the run down.
          swept.push({ chain: trigger.chain, found: [] })
          notes.push(`${trigger.chain} failed: ${String(cause?.message ?? cause).slice(0, 120)}`)
        }
      }

      const matched = firstMatches(swept)
      const now = new Date()
      let written = 0
      for (const [id, { chain, payload }] of matched) {
        const { error } = await db
          .from('outreach_prospects')
          .update(patchFor(chain, payload, now))
          .eq('id', id)
          // Repeated on the write so a concurrent run's chain is not overwritten.
          .is('chain', null)
          .is('contacted_at', null)
        if (error) throw new Error(error.message)
        written += 1
      }
      counts.changed = written

      return { note: `${written} put on a chain · ${notes.join(' · ')}`.slice(0, 500) }
    },
  })
}
