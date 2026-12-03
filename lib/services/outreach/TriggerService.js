/**
 * Picks which businesses chainwork's trigger adapters may judge, and what a match writes on the row.
 * A business already contacted, replied, bounced or on a chain is never moved: a chain stopped halfway reads as lost interest.
 */

import { listingSource } from 'chainwork/adapters/listing/judge.js'
import { builderSource } from 'chainwork/adapters/builder/judge.js'
import { growthSource } from 'chainwork/adapters/growth/judge.js'
import { reactivationSource } from 'chainwork/adapters/reactivation/judge.js'
import { siteHealthSource } from 'chainwork/adapters/site-health/visit.js'
import { timedFetch } from '../http/TimedFetchService.js'

/** Columns a trigger reads, which is everything any of them judges on. */
export const TRIGGER_COLUMNS =
  'id, name, website, place_id, stage, source, chain, site_kind, business_status, ' +
  'place_photos, rating_count, rating_count_first, created_at, updated_at, contacted_at, ' +
  'replied_at, bounced_at, skip_reason, email'

/** Businesses offered to the triggers at a time, so one run is bounded. */
export const TRIGGER_BATCH = 300

/** How long a page is given to answer while a builder is being read off it. */
const READ_TIMEOUT_MS = 10_000

/** How much of a page is read, which is far past where a builder names itself. */
const READ_BYTES = 200_000

/** Whether a business may be offered to a trigger: has an email, not contacted, not on a chain. */
export function movable(row) {
  if (!row?.email) return false
  if (row.replied_at || row.bounced_at) return false
  if (row.contacted_at) return false
  if (row.chain) return false
  return ['enriched', 'audited', 'queued'].includes(String(row.stage ?? ''))
}

/** The page a builder is read off, bounded so one slow site cannot stall a sweep. */
async function readPage(website) {
  const address = /^https?:\/\//i.test(website) ? website : `https://${website}`
  const answer = await timedFetch(
    address,
    { redirect: 'follow', headers: { accept: 'text/html' } },
    READ_TIMEOUT_MS
  )
  if (!answer?.ok) throw new Error(`the page answered ${answer?.status ?? 'nothing'}`)
  const page = await answer.text()
  return page.slice(0, READ_BYTES)
}

/**
 * The triggers, strongest signal first. Order matters: when a business matches two, the first one wins.
 *
 * @param {() => Promise<object[]>} rows Answers the businesses to offer.
 */
export function triggersFor(rows) {
  return [
    { chain: 'broken-site', source: siteHealthSource({ rows, how: { fetch: timedFetch } }) },
    { chain: 'listing', source: listingSource({ rows }) },
    { chain: 'builder', source: builderSource({ rows, read: readPage }) },
    { chain: 'growing', source: growthSource({ rows }) },
    { chain: 'again', source: reactivationSource({ rows }) },
  ]
}

/**
 * What a matched business has written on it. `fault_says` is stored, not recomputed, so its figures stay true to the check date.
 *
 * @param {string} chain The chain it goes on.
 * @param {object} payload What the trigger found.
 * @param {Date} now
 */
export function patchFor(chain, payload, now = new Date()) {
  return {
    chain,
    fault: payload?.fault ?? null,
    fault_says: payload?.says ?? null,
    fault_at: payload?.fault_at ?? null,
    fault_checked_at: payload?.checked_at ?? now.toISOString(),
    fault_payload: payload ?? null,
  }
}

/**
 * The first match for each business across every trigger, in trigger order.
 *
 * @param {Array<{chain: string, found: object[]}>} swept One entry per trigger,
 *   strongest first.
 * @returns {Map<string, {chain: string, payload: object}>} Keyed on the row id.
 */
export function firstMatches(swept) {
  const held = new Map()
  for (const { chain, found } of swept) {
    for (const row of found ?? []) {
      if (held.has(row.ref)) continue
      held.set(row.ref, { chain, payload: row.payload })
    }
  }
  return held
}
