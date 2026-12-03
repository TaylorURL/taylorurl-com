/** Runs one PageSpeed Insights report and reads out the scores, metrics and savings every caller quotes. */

import { wait } from '../../../utils/time/WaitUtility.js'

const PSI_ENDPOINT = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'

/** A report runs two real page loads on Google's hardware. */
const PSI_TIMEOUT_MS = 60_000

// Lighthouse often answers 500 at random; the same address seconds later scores normally.
export const PSI_RETRY_PAUSE_MS = 2000

// A retry with less time left than this can't finish and would hide the real error behind a timeout.
export const PSI_RETRY_FLOOR_MS = 20_000

/** Savings listed against a reading, largest first. */
const OPPORTUNITY_LIMIT = 5

// Category id to stored column.
const CATEGORIES = {
  performance: 'audit_score',
  accessibility: 'accessibility_score',
  'best-practices': 'best_practices_score',
  seo: 'seo_score',
}

// The five metrics the Lighthouse performance score is built from.
const METRICS = {
  'first-contentful-paint': 'first_contentful_paint',
  'largest-contentful-paint': 'largest_contentful_paint',
  'total-blocking-time': 'total_blocking_time',
  'cumulative-layout-shift': 'cumulative_layout_shift',
  'speed-index': 'speed_index',
}

/**
 * The report for one site, or a throw carrying what the API said, with the key removed.
 * A 5xx is retried while the budget allows; anything below 500 would repeat, so it throws at once.
 *
 * @param {string} website The address to measure.
 * @param {{ key?: string, timeoutMs?: number, budgetMs?: number, get?: typeof fetch }} [options]
 *   `timeoutMs` bounds one report; `budgetMs` is what the caller can afford for
 *   all of them, and a second report starts only inside what is left of it.
 * @returns {Promise<object>} The API's own JSON.
 */
export async function measure(website, options = {}) {
  const {
    key = process.env.GOOGLE_PAGESPEED_API_KEY || '',
    timeoutMs = PSI_TIMEOUT_MS,
    budgetMs = timeoutMs,
    get = fetch,
  } = options

  const url = new URL(PSI_ENDPOINT)
  url.searchParams.set('url', website)
  url.searchParams.set('strategy', 'mobile')
  // Repeating `category` gets all four in one page load.
  for (const category of Object.keys(CATEGORIES)) url.searchParams.append('category', category)
  if (key) url.searchParams.set('key', key)

  const deadline = Date.now() + budgetMs
  const remaining = () => deadline - Date.now()

  for (;;) {
    const upstream = await get(url, {
      signal: AbortSignal.timeout(Math.max(Math.min(timeoutMs, remaining()), 1)),
      headers: { Accept: 'application/json' },
    })
    if (upstream.ok) return upstream.json()

    const said = await upstream.text().catch(() => '')
    const detail = (key ? said.replaceAll(key, '[redacted]') : said).slice(0, 300)
    const fault = new Error(`pagespeed answered ${upstream.status} ${detail}`.trim())

    if (upstream.status < 500) throw fault
    if (remaining() - PSI_RETRY_PAUSE_MS < PSI_RETRY_FLOOR_MS) throw fault
    await wait(PSI_RETRY_PAUSE_MS)
  }
}

/** A category's fraction as the whole number out of 100 it is stored as. */
const outOfHundred = fraction => (typeof fraction === 'number' ? Math.round(fraction * 100) : null)

/**
 * The part of a report worth keeping against the row it was run for.
 *
 * @param {object} report A PageSpeed Insights response.
 * @returns {{scores: object, raw: object}} The scores under their column names,
 *   and the faithful record of what the report answered.
 */
export function reading(report) {
  const house = report?.lighthouseResult ?? {}
  const audits = house.audits ?? {}

  const scores = {}
  const categories = {}
  for (const [id, column] of Object.entries(CATEGORIES)) {
    scores[column] = outOfHundred(house.categories?.[id]?.score)
    categories[id] = scores[column]
  }

  const metrics = {}
  for (const [id, name] of Object.entries(METRICS)) {
    const audit = audits[id]
    if (!audit) continue
    metrics[name] = {
      score: audit.score ?? null,
      numeric: audit.numericValue ?? null,
      display: audit.displayValue ?? null,
    }
  }

  const opportunities = Object.entries(audits)
    .filter(([, audit]) => audit?.details?.type === 'opportunity' && audit.numericValue > 0)
    .map(([id, audit]) => ({
      id,
      title: audit.title ?? id,
      savings_ms: Math.round(audit.numericValue),
    }))
    .sort((first, second) => second.savings_ms - first.savings_ms)
    .slice(0, OPPORTUNITY_LIMIT)

  return {
    scores,
    raw: {
      strategy: 'mobile',
      final_url: house.finalDisplayedUrl ?? house.finalUrl ?? null,
      fetched_at: house.fetchTime ?? null,
      lighthouse_version: house.lighthouseVersion ?? null,
      categories,
      metrics,
      opportunities,
    },
  }
}
