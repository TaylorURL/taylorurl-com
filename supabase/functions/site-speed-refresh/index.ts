/**
 * Keeps the Vitals readings current: a database cron calls it with the key held in `app_secrets`.
 * One site and one strategy per call, since a single PageSpeed run can take up to 90 seconds.
 */
import { serviceClient } from '../_shared/services/db/DBClientService.ts'

const PSI = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo']
const TIMEOUT_MS = 120_000
const BATCH = 1
// A full sweep of every pair takes under three hours, so a pair with no reading this much younger
// than its last try has failed several sweeps in a row.
const UNMEASURED_HOURS = 12

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function score(cats: Record<string, { score?: number }>, key: string): number | null {
  const raw = cats?.[key]?.score
  return typeof raw === 'number' ? Math.round(raw * 100) : null
}

function millis(audits: Record<string, { numericValue?: number }>, key: string): number | null {
  const raw = audits?.[key]?.numericValue
  return typeof raw === 'number' ? Math.round(raw) : null
}

/** The www host where a site lists one: that is where a visitor is sent. */
function measurable(origins: string[] | null): string | null {
  const list = (origins ?? []).filter(o => /^https?:\/\//i.test(o))
  if (!list.length) return null
  return list.find(o => /:\/\/www\./i.test(o)) ?? list[0]
}

async function secret(db: ReturnType<typeof serviceClient>, name: string) {
  const { data } = await db.from('app_secrets').select('value').eq('name', name).maybeSingle()
  return data?.value ?? null
}

async function measure(url: string, strategy: string, key: string | null) {
  const query = new URLSearchParams({ url, strategy })
  for (const category of CATEGORIES) query.append('category', category)
  if (key) query.set('key', key)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(`${PSI}?${query}`, { signal: controller.signal })
    if (!response.ok) return { error: `PageSpeed answered ${response.status}` }
    const payload = await response.json()
    const lighthouse = payload?.lighthouseResult
    const categories = lighthouse?.categories ?? {}
    const audits = lighthouse?.audits ?? {}
    // No performance score means Lighthouse could not finish; storing it would blank a good reading.
    const performance = score(categories, 'performance')
    if (performance === null) return { error: 'Lighthouse returned no performance score' }
    return {
      scores: {
        performance,
        accessibility: score(categories, 'accessibility'),
        best_practices: score(categories, 'best-practices'),
        seo: score(categories, 'seo'),
        fcp_ms: millis(audits, 'first-contentful-paint'),
        lcp_ms: millis(audits, 'largest-contentful-paint'),
        tbt_ms: millis(audits, 'total-blocking-time'),
        si_ms: millis(audits, 'speed-index'),
        cls: audits?.['cumulative-layout-shift']?.numericValue ?? null,
      },
    }
  } catch (err) {
    return { error: (err as Error).name === 'AbortError' ? 'timed out' : String(err).slice(0, 120) }
  } finally {
    clearTimeout(timer)
  }
}

/** Pairs already tried whose reading is missing or older than UNMEASURED_HOURS. */
async function unmeasured(db: ReturnType<typeof serviceClient>) {
  const [tried, readings, sites] = await Promise.all([
    db.from('site_speed_attempt').select('site_id, strategy, attempted_at'),
    db.from('site_speed').select('site_id, strategy, fetched_at'),
    db.from('analytics_sites').select('id, name'),
  ])
  const failed = tried.error ?? readings.error ?? sites.error
  if (failed) throw new Error(failed.message)
  const fetched = new Map(
    (readings.data ?? []).map(r => [`${r.site_id}/${r.strategy}`, Date.parse(r.fetched_at)])
  )
  const names = new Map((sites.data ?? []).map(s => [s.id, s.name]))
  const limit = UNMEASURED_HOURS * 3600_000
  return (tried.data ?? [])
    .filter(t => names.has(t.site_id))
    .filter(t => {
      const last = fetched.get(`${t.site_id}/${t.strategy}`)
      return last === undefined || Date.parse(t.attempted_at) - last > limit
    })
    .map(t => `${names.get(t.site_id)} ${t.strategy}`)
    .sort()
}

Deno.serve(async (req: Request) => {
  const db = serviceClient()

  const expected = await secret(db, 'speed_refresh_key')
  if (!expected) return json({ error: 'no refresh key configured' }, 500)
  if (req.headers.get('x-refresh-key') !== expected) return json({ error: 'not authorized' }, 401)

  // Least recently tried first, and anything never tried before that.
  const { data: due, error } = await db.rpc('site_speed_due', { p_limit: BATCH })
  if (error) return json({ error: error.message }, 500)

  const key = await secret(db, 'google_pagespeed_api_key')
  const outcome: Record<string, string>[] = []

  for (const row of due ?? []) {
    // Stamped before the work, so a pair that cannot be measured still moves to the back.
    await db.rpc('site_speed_attempted', { p_site: row.site_id, p_strategy: row.strategy })

    const url = measurable(row.origins)
    if (!url) {
      outcome.push({ site: row.name, strategy: row.strategy, result: 'no address to measure' })
      continue
    }

    const attempt = await measure(url, row.strategy, key)
    if (attempt.error) {
      outcome.push({ site: row.name, strategy: row.strategy, result: attempt.error })
      continue
    }

    const { error: writeError } = await db.from('site_speed').upsert(
      {
        site_id: row.site_id,
        strategy: row.strategy,
        url,
        ...attempt.scores,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: 'site_id,strategy' }
    )
    outcome.push({
      site: row.name,
      strategy: row.strategy,
      result: writeError ? writeError.message : `measured ${attempt.scores!.performance}`,
    })
  }

  // The job monitor reads a top-level `error` as a failed call, which is how a stale site is raised.
  const stale = await unmeasured(db)
  if (stale.length) {
    return json({
      outcome,
      unmeasured: stale,
      error: `${stale.length} site reading(s) not measured in over ${UNMEASURED_HOURS} hours of tries: ${stale.join(', ')}`,
    })
  }
  return json({ outcome, unmeasured: stale })
})
