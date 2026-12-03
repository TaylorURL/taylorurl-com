/**
 * Limits and page shape for the public speed check. The reading comes from the
 * same modules outreach uses, so a figure on the page matches one in a letter.
 */

import { normalise, shapeOf } from '../outreach/prospects/AddressUtility.js'
import { GOOD_FLOOR, bandOf, supporting, verdict, verify } from '../outreach/audit/BandUtility.js'
import { filmstripFor } from '../../services/speed-check/FilmstripService.js'

/**
 * Each reading costs a PageSpeed run and a screenshot, so these stop scripts
 * from running up a bill. The daily total holds even if the caller changes IP.
 */
const LIMITS = {
  perCallerHour: 3,
  perCallerDay: 8,
  perEmailDay: 3,
  perDay: 150,
}

/** How long a reading of one host stands in for the next request about it. */
const FRESH_MS = 6 * 60 * 60 * 1000

export const HOUR_MS = 60 * 60 * 1000
export const DAY_MS = 24 * HOUR_MS

// Ordered by how much Lighthouse weighs each one.
const METRIC_LABELS = [
  ['largest_contentful_paint', 'Largest Contentful Paint'],
  ['total_blocking_time', 'Total Blocking Time'],
  ['cumulative_layout_shift', 'Cumulative Layout Shift'],
  ['first_contentful_paint', 'First Contentful Paint'],
  ['speed_index', 'Speed Index'],
]

const CATEGORY_LABELS = [
  ['audit_score', 'Performance'],
  ['accessibility_score', 'Accessibility'],
  ['best_practices_score', 'Best Practices'],
  ['seo_score', 'SEO'],
]

/** Refusals that only matter for cold outreach; this form accepts these addresses. */
const SENDERS_OWN = new Set(['role_box', 'not_a_person', 'platform', 'held_domain'])

/**
 * The cleaned address, or the reason it is refused. Shared boxes like `info@`
 * pass; throwaway domains do not, since they are how free readings get farmed.
 *
 * @param {string} value Whatever was typed in the field.
 * @returns {{ email: string } | { fault: string }}
 */
export function readEmail(value) {
  const email = normalise(value)
  if (!email) return { fault: 'Enter an email address.' }

  const refused = shapeOf(email)
  if (refused?.reason === 'disposable') {
    return { fault: 'That is a throwaway address. Use one you can be reached at.' }
  }
  if (refused && !SENDERS_OWN.has(refused.reason)) {
    return { fault: 'That does not look like an email address.' }
  }

  return { email }
}

/**
 * Whether a limit has been reached. Counts come from the database so they hold
 * across every running server instance.
 *
 * @param {{callerHour: number, callerDay: number, emailDay: number, day: number}} counts
 * @returns {string|null} The sentence to answer with, or null to go ahead.
 */
export function overCeiling(counts) {
  if (counts.callerHour >= LIMITS.perCallerHour || counts.callerDay >= LIMITS.perCallerDay) {
    return 'That is as many checks as this connection gets today. Get in touch and the reading comes with a person attached.'
  }
  if (counts.emailDay >= LIMITS.perEmailDay) {
    return 'That address has had its checks for today. Get in touch and the reading comes with a person attached.'
  }
  if (counts.day >= LIMITS.perDay) {
    return 'The checks for today have all been run. Try again tomorrow, or get in touch.'
  }
  return null
}

/**
 * Whether an earlier reading of the host is recent enough to reuse. The score
 * moves only a few points between runs, so reuse saves quota at no real cost.
 *
 * @param {object|null} row The most recent finished reading of that host.
 * @param {number} [now]
 * @returns {boolean}
 */
export function stillFresh(row, now = Date.now()) {
  if (!row?.created_at || row.status !== 'done') return false
  const taken = new Date(row.created_at).getTime()
  if (!Number.isFinite(taken)) return false
  return now - taken < FRESH_MS
}

const categoryOf = (row, column, label) => ({
  label,
  value: typeof row[column] === 'number' ? row[column] : null,
  band: bandOf(row[column]),
})

/**
 * The reading in the shape the page draws. Built from the stored row so reused
 * and fresh readings look the same.
 *
 * @param {object} row A row from `speed_checks` at status 'done'.
 * @returns {object} What the page is handed.
 */
export function readingFor(row) {
  const raw = row.audit_raw ?? {}
  const metrics = raw.metrics ?? {}

  return {
    site: row.site,
    host: row.host,
    score: typeof row.score === 'number' ? row.score : null,
    band: bandOf(row.score),
    verdict: verdict(row.score),
    goodFloor: GOOD_FLOOR,
    categories: CATEGORY_LABELS.map(([column, label]) => categoryOf(row, column, label)),
    short: supporting(row),
    metrics: METRIC_LABELS.filter(([name]) => metrics[name]?.display).map(([name, label]) => ({
      label,
      display: metrics[name].display,
    })),
    opportunities: (raw.opportunities ?? []).map(entry => ({
      title: entry.title,
      savings: Math.round((entry.savings_ms ?? 0) / 100) / 10,
    })),
    shot: row.shot_url ?? null,
    // Null for older rows saved without frames; the page then hides the strip.
    filmstrip: filmstripFor(row.filmstrip, metrics),
    measuredAt: row.created_at ?? null,
    verify: verify(row.site),
  }
}
