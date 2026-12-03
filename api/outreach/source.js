/**
 * Sweeps a slice of the town x trade grid through Google Places text search and files results as 'found' prospects.
 * The cursor moves only after a slice is swept, so a run that returns early or dies costs nothing and repeats the slice.
 */

import { columnMissing } from '../../lib/services/db/RowService.js'
import { queueFloorFor } from '../../lib/utils/outreach/sending/SendLimitUtility.js'
import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'

const PLACES_ENDPOINT = 'https://places.googleapis.com/v1/places:searchText'
// Billed once at the highest tier in the mask. Phone and website are Enterprise, so rating, status and type ride free;
// dropping phone or website would leave rating paying for Enterprise alone.
const FIELD_MASK =
  'nextPageToken,places.id,places.displayName,places.formattedAddress,' +
  'places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,' +
  'places.businessStatus,places.primaryType'

const API_KEY = process.env.GOOGLE_PLACES_API_KEY || ''

/** Pairs per run. Each pair is up to PAGES_PER_QUERY searches; raise only with maxDuration and SEARCH_TIMEOUT_MS in mind. */
const QUERIES_PER_RUN = 6

/** Google stops issuing page tokens after the third page (60 results), so this is the API's limit, not a budget. */
const PAGES_PER_QUERY = 3

/** Places API maximum per page. */
const RESULTS_PER_PAGE = 20

/** Minutes between cron runs; must match vercel.json. */
const RUNS_EVERY = 30

/** Minutes between sweeps while the queue is above its floor. */
export const SWEEPS_EVERY = 120

/** Google's per-day quota resets at midnight in this zone. */
const QUOTA_ZONE = 'America/Los_Angeles'

/** Prefix of a sweeping run's ledger note; history() finds the last sweep by it. */
const SWEPT = 'Swept'
const SEARCH_TIMEOUT_MS = 10_000

/**
 * Worst case is 18 sequential searches at the 10 s timeout. Too small a window makes a killed run repeat the same slice forever.
 */
export const config = { maxDuration: 300 }

/** Stops starting pairs with one pair's worth of window left, so advance() always runs. */
const LAST_PAIR_STARTS_MS = config.maxDuration * 1000 - PAGES_PER_QUERY * SEARCH_TIMEOUT_MS - 10_000

/** updated_at is left alone: it records the last manual settings change. */
async function advance(db, cursor) {
  const { error } = await db.from('outreach_settings').update({ source_cursor: cursor }).eq('id', 1)
  if (error) throw new Error(error.message)
}

function grid(settings) {
  const pairs = []
  for (const town of settings.towns) {
    for (const trade of settings.trades) {
      if (town && trade) pairs.push({ town, trade })
    }
  }
  return pairs
}

/** One page of results plus the next-page token; throws with Google's message on failure. */
async function search(query, token) {
  const upstream = await fetch(PLACES_ENDPOINT, {
    method: 'POST',
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': API_KEY,
      'X-Goog-FieldMask': FIELD_MASK,
    },
    // A token stands for a query that was already asked, so everything beside
    // it has to be the query that was asked: change the text or the page size
    // on the way through and the endpoint refuses the token rather than
    // answering a different search.
    body: JSON.stringify({
      textQuery: query,
      pageSize: RESULTS_PER_PAGE,
      ...(token ? { pageToken: token } : {}),
    }),
  })

  if (!upstream.ok) {
    const said = await upstream.text().catch(() => '')
    const detail = said.replaceAll(API_KEY, '[redacted]').slice(0, 300)
    throw new Error(`places answered ${upstream.status} ${detail}`.trim())
  }

  const body = await upstream.json()
  return {
    places: Array.isArray(body.places) ? body.places : [],
    token: body.nextPageToken || null,
  }
}

/**
 * Reads every page of one search. Only a first-page failure throws; a later one keeps what was read.
 * Dedupes ids because ranks can shift between pages.
 */
async function pages(query) {
  const found = []
  const seen = new Set()
  let token = null
  for (let page = 0; page < PAGES_PER_QUERY; page += 1) {
    let answer
    try {
      answer = await search(query, token)
    } catch (cause) {
      if (!page) throw cause
      break
    }
    for (const place of answer.places) {
      if (!place?.id || seen.has(place.id)) continue
      seen.add(place.id)
      found.push(place)
    }
    token = answer.token
    if (!token) break
  }
  return found
}

/** Value written to `source` on every row this job files. */
export const SOURCE = 'places'

/** Anchored at both ends so a town like "Texas City" is not read as the state. */
const TEXAS = /^(?:tx|texas)(?:\s+\d{5}(?:-\d{4})?)?$/i

/**
 * The town from the listing's address, not the searched town: searches return neighboring towns, and the town is quoted in letters.
 * Falls back to the searched town when the address has none.
 */
function townOf(address, searched) {
  const parts = String(address ?? '')
    .split(',')
    .map(part => part.trim())
  const state = parts.findIndex(part => TEXAS.test(part))
  return (state > 0 ? parts[state - 1] : '') || searched
}

/**
 * One place as a prospect row, or null without an id or name.
 * A null rating_count means no reviews, or a row filed before the mask carried it, so YouthUtility reads null as unknown.
 */
export function prospect(place, town, trade) {
  const name = place?.displayName?.text?.trim()
  if (!place?.id || !name) return null
  return {
    place_id: place.id,
    source: SOURCE,
    source_ref: place.id,
    name,
    address: place.formattedAddress ?? null,
    phone: place.nationalPhoneNumber ?? null,
    website: place.websiteUri ?? null,
    rating: place.rating ?? null,
    rating_count: place.userRatingCount ?? null,
    business_status: place.businessStatus ?? null,
    place_type: place.primaryType ?? null,
    town: townOf(place.formattedAddress, town),
    trade,
  }
}

/** Whether the optional rating_count_first column exists; it is missing in some databases. */
async function firstCount(db) {
  const { error } = await db.from('outreach_prospects').select('rating_count_first').limit(1)
  if (!error) return true
  if (columnMissing(error)) return false
  throw new Error(error.message)
}

/**
 * Upserts on place_id. Fields left out (stage, email) are not overwritten. New rows go in their own call
 * because they carry rating_count_first, which must never be rewritten on existing rows.
 */
async function save(db, rows) {
  if (!rows.length) return
  const { error } = await db.from('outreach_prospects').upsert(rows, { onConflict: 'place_id' })
  if (error) throw new Error(error.message)
}

async function known(db, ids) {
  const { data, error } = await db.from('outreach_prospects').select('place_id').in('place_id', ids)
  if (error) throw new Error(error.message)
  return new Set(data.map(row => row.place_id))
}

function quotaDay(at) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: QUOTA_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at instanceof Date ? at : new Date(at))
}

/** True only for the per-day quota; a per-minute 429 clears by the next pair. */
function quotaSpent(message) {
  return /\b429\b/.test(String(message ?? '')) && /per day/i.test(String(message ?? ''))
}

/**
 * Queue and backlog counts against the floor. A stage count is used instead of the planned queue because it is cheap;
 * it overcounts slightly, which is the safe side. Short only when both are under the floor.
 */
async function demand(db, settings) {
  const floor = queueFloorFor(Number(settings.daily_cap))
  const [queue, backlog] = await Promise.all([
    db
      .from('outreach_prospects')
      .select('id', { count: 'exact', head: true })
      .in('stage', ['audited', 'enriched'])
      .not('email', 'is', null),
    db.from('outreach_prospects').select('id', { count: 'exact', head: true }).eq('stage', 'found'),
  ])
  if (queue.error) throw new Error(queue.error.message)
  if (backlog.error) throw new Error(backlog.error.message)
  const queued = queue.count ?? 0
  const found = backlog.count ?? 0
  return { floor, queued, found, short: queued < floor && found < floor }
}

/** Last sweep time and whether the day's quota was hit, read from the runs ledger. */
async function history(db) {
  const [swept, failed] = await Promise.all([
    db
      .from('outreach_runs')
      .select('started_at')
      .eq('job', 'source')
      .like('note', `${SWEPT}%`)
      .order('started_at', { ascending: false })
      .limit(1),
    db
      .from('outreach_runs')
      .select('started_at, error')
      .eq('job', 'source')
      .not('error', 'is', null)
      .order('started_at', { ascending: false })
      .limit(1),
  ])
  if (swept.error) throw new Error(swept.error.message)
  if (failed.error) throw new Error(failed.error.message)
  const last = failed.data?.[0]
  return {
    sweptAt: swept.data?.[0]?.started_at ?? null,
    quotaSpentAt: last && quotaSpent(last.error) ? last.started_at : null,
  }
}

/**
 * A short queue always sweeps; otherwise sweep every SWEEPS_EVERY minutes, allowing half a cron interval early.
 *
 * @param {{short: boolean, sweptMinutesAgo: number|null}} state
 * @returns {boolean}
 */
export function sweepDue({ short, sweptMinutesAgo }) {
  if (short) return true
  return sweptMinutesAgo === null || sweptMinutesAgo >= SWEEPS_EVERY - RUNS_EVERY / 2
}

const count = value => new Intl.NumberFormat('en-US').format(value)

function standing({ queued, floor, found }) {
  return `${count(queued)} waiting against a floor of ${count(floor)}, ${count(found)} found and not yet enriched`
}

export async function work({ db, settings, counts, clock = Date.now, now = new Date() }) {
  if (!settings.sourcing_enabled) return { skipped: 'sourcing is switched off' }
  if (!API_KEY) throw new Error('GOOGLE_PLACES_API_KEY is not set')

  const pairs = grid(settings)
  if (!pairs.length) return { skipped: 'no towns or trades are configured' }

  const [need, ledger] = await Promise.all([demand(db, settings), history(db)])
  if (ledger.quotaSpentAt && quotaDay(ledger.quotaSpentAt) === quotaDay(now)) {
    const reason = 'the Places search quota for the day is spent, and it resets at midnight Pacific'
    return { skipped: reason, note: `Held: ${reason}. ${standing(need)}.`, ...need }
  }
  const sweptMinutesAgo = ledger.sweptAt
    ? Math.max(0, (now.getTime() - new Date(ledger.sweptAt).getTime()) / 60_000)
    : null
  if (!sweepDue({ short: need.short, sweptMinutesAgo })) {
    const ago = `${count(Math.round(sweptMinutesAgo))} minutes ago`
    const reason = `the queue is above its floor and the map was swept ${ago}`
    return { skipped: reason, note: `Held: ${standing(need)}, map swept ${ago}.`, ...need }
  }

  const width = Math.min(QUERIES_PER_RUN, pairs.length)
  // Towns and trades are edited from the console, so the stored cursor may be past the end of the current grid.
  const start = Number(settings.source_cursor)
  const offset = Number.isFinite(start) && start > 0 ? start % pairs.length : 0
  const slice = []
  for (let step = 0; step < width; step += 1) slice.push(pairs[(offset + step) % pairs.length])

  const began = clock()
  const firsts = await firstCount(db)
  const failures = []
  let taken = 0
  let quota = null
  for (const { town, trade } of slice) {
    // The first pair always runs, so even a slow endpoint advances the cursor.
    if (taken && clock() - began > LAST_PAIR_STARTS_MS) break
    let places
    try {
      places = await pages(`${trade} in ${town} TX`)
    } catch (cause) {
      // The per-day quota will refuse every remaining pair; leave this one untaken so the cursor stays on it.
      if (quotaSpent(cause.message)) {
        quota = `${trade} in ${town}: ${cause.message}`
        break
      }
      taken += 1
      failures.push(`${trade} in ${town}: ${cause.message}`)
      continue
    }
    taken += 1

    const rows = places.map(place => prospect(place, town, trade)).filter(Boolean)
    counts.examined += rows.length
    if (!rows.length) continue

    const already = await known(
      db,
      rows.map(row => row.place_id)
    )

    // rating_count_first is stamped only on rows first seen in this search, which keeps it write-once.
    const filing = rows.filter(row => !already.has(row.place_id))
    const stamped = firsts
      ? filing.map(row => ({ ...row, rating_count_first: row.rating_count }))
      : []
    const rest = stamped.length ? rows.filter(row => already.has(row.place_id)) : rows

    await save(db, rest)
    await save(db, stamped)

    counts.changed += filing.length
  }

  // Thrown so later runs can read the quota error from the ledger and hold.
  if (quota && !taken) throw new Error(quota)
  if (failures.length === taken) throw new Error(failures[0])

  // Advance by pairs actually reached, so skipped pairs are next run's.
  const next = (offset + taken) % pairs.length
  await advance(db, next)

  return {
    pairs: pairs.length,
    offset,
    next,
    searched: taken - failures.length,
    failed: failures.length,
    ...need,
    note: `${SWEPT} ${count(taken)} pairs from ${count(offset)} of ${count(pairs.length)}: ${standing(need)}.`,
    ...(taken < slice.length ? { left: slice.length - taken } : {}),
    ...(failures.length ? { failures: failures.slice(0, 3) } : {}),
    ...(quota ? { error: quota } : {}),
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({ request, response, job: 'source', work })
}
