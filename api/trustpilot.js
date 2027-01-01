/**
 * Reads the TrustBox data endpoint: the profile page 403s non-browser requests.
 * Never answers 204, since an empty body looks like a profile with no reviews.
 */
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import {
  TRUSTPILOT_DATA_URL,
  TRUSTPILOT_EVALUATE_URL,
  TRUSTPILOT_PROFILE_URL,
} from '../src/constants/reputation/TrustpilotConstants.js'
import { trustScoreLabel } from '../src/utils/reputation/TrustScoreUtility.js'
import {
  STANDING_MAX_AGE_DAYS,
  TRUSTPILOT_STANDING,
} from '../src/constants/reputation/TrustpilotStandingConstants.js'

const REQUEST_TIMEOUT_MS = 4000
const REPORT_TIMEOUT_MS = 2000
const DAY_MS = 24 * 60 * 60 * 1000

// Must match the reporter URL in ErrorReporterService.js; TrustpilotConstants.test.js compares them.
const ERROR_REPORT_URL = 'https://sunday.tail1f78d7.ts.net/report'

// Failures cache five minutes: recovery shows fast, an outage still spares the origin.
const CACHE_LIVE = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'
const CACHE_DEGRADED = 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'

// One report per failure kind per hour, per warm instance; a new kind always reports.
const REPORT_INTERVAL_MS = 60 * 60 * 1000
let lastReport = { reason: '', at: 0 }

/**
 * The aggregate inside a TrustBox payload. Zero reviews is a valid reading.
 *
 * @param {unknown} payload A parsed TrustBox response.
 * @returns {{rating: number, stars: number, reviewCount: number, label: string} | null}
 *   The reading, or null when the payload carries no aggregate.
 */
export function readingFrom(payload) {
  const unit = payload?.businessUnit ?? payload?.businessEntity
  const reviewCount = unit?.numberOfReviews?.total
  // A missing count means the payload shape changed, not zero reviews.
  if (!Number.isInteger(reviewCount) || reviewCount < 0) return null
  if (reviewCount === 0) return { rating: 0, stars: 0, reviewCount: 0, label: '' }

  const rating = unit.trustScore
  if (!Number.isFinite(rating) || rating <= 0 || rating > 5) return null
  const stars = unit.stars
  const named = typeof payload.starsString === 'string' ? payload.starsString.trim() : ''

  return {
    rating: Math.round(rating * 10) / 10,
    // Trustpilot's half-star value matches the profile; the raw score is the fallback.
    stars: Number.isFinite(stars) && stars > 0 && stars <= 5 ? stars : rating,
    reviewCount,
    label: named || trustScoreLabel(rating),
  }
}

/**
 * The committed reading, while it is still young enough to stand for the live one.
 *
 * @param {number} now Milliseconds since the epoch.
 * @returns {{rating: number, stars: number, reviewCount: number, label: string,
 *   capturedAt: string} | null} The standing, or null once it has aged out.
 */
export function standingWithin(now) {
  const captured = Date.parse(`${TRUSTPILOT_STANDING.capturedAt}T00:00:00Z`)
  if (!Number.isFinite(captured)) return null
  if (now - captured > STANDING_MAX_AGE_DAYS * DAY_MS) return null
  if (!(TRUSTPILOT_STANDING.reviewCount > 0)) return null
  return TRUSTPILOT_STANDING
}

/**
 * Asks Trustpilot for the aggregate. The four failure kinds stay separate
 * because each needs a different fix.
 *
 * @param {typeof fetch} fetchImpl The fetch to use.
 * @returns {Promise<{reading: object} | {failure: string, detail: string}>}
 */
async function readTrustpilot(fetchImpl) {
  let response
  try {
    response = await fetchImpl(TRUSTPILOT_DATA_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError'
    return {
      failure: timedOut ? 'timed out' : 'unreachable',
      detail: timedOut ? `no answer in ${REQUEST_TIMEOUT_MS}ms` : String(error?.message ?? error),
    }
  }

  if (!response.ok) {
    return { failure: 'refused', detail: `Trustpilot answered ${response.status}` }
  }

  let payload
  try {
    payload = JSON.parse(await response.text())
  } catch {
    return { failure: 'unreadable', detail: 'the body is not JSON' }
  }

  const reading = readingFrom(payload)
  if (!reading) {
    const keys = Object.keys(payload ?? {}).join(', ')
    return { failure: 'unrecognised', detail: `no aggregate in a payload of: ${keys || 'nothing'}` }
  }
  return { reading }
}

/**
 * What the endpoint should answer, without a response object, so tests can drive every branch.
 * @param {{fetchImpl?: typeof fetch, now?: number}} [options]
 * @returns {Promise<Standing>}
 * @typedef {object} Standing
 * @property {number} status
 * @property {string} cache
 * @property {object} body
 * @property {{reason: string, detail: string}} [failure]
 */
export async function standing({ fetchImpl = fetch, now = Date.now() } = {}) {
  const links = { profileUrl: TRUSTPILOT_PROFILE_URL, evaluateUrl: TRUSTPILOT_EVALUATE_URL }
  const result = await readTrustpilot(fetchImpl)

  if (result.reading) {
    return {
      status: 200,
      cache: CACHE_LIVE,
      body: {
        ...result.reading,
        ...links,
        source: 'trustpilot',
        fetchedAt: new Date(now).toISOString(),
      },
    }
  }

  const failure = { reason: result.failure, detail: result.detail }
  const held = standingWithin(now)
  if (held) {
    return {
      status: 200,
      cache: CACHE_DEGRADED,
      body: { ...held, ...links, source: 'standing' },
      failure,
    }
  }

  // Failure details go to the log only, never into the public body.
  return {
    status: 503,
    cache: CACHE_DEGRADED,
    body: { ...links, source: 'none', error: 'The Trustpilot rating could not be read just now.' },
    failure,
  }
}

/**
 * Logs a failure and posts it to the error collector the browser reporter uses.
 *
 * @param {{reason: string, detail: string}} failure What went wrong.
 * @param {boolean} degraded Whether a committed reading stood in for the live one.
 * @param {number} now Milliseconds since the epoch.
 */
async function report(failure, degraded, now) {
  if (failure.reason === lastReport.reason && now - lastReport.at < REPORT_INTERVAL_MS) return
  lastReport = { reason: failure.reason, at: now }

  const served = degraded ? 'serving the last committed reading' : 'no rating to serve'
  const message = `Trustpilot rating ${failure.reason}: ${failure.detail} — ${served}`
  console.error(`[trustpilot] ${message}`)

  try {
    await fetch(ERROR_REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site: 'TaylorURL',
        kind: 'api',
        message,
        stack: '',
        url: TRUSTPILOT_DATA_URL,
        userAgent: 'api/trustpilot',
      }),
      signal: AbortSignal.timeout(REPORT_TIMEOUT_MS),
    })
  } catch {
    // The console line above already records it.
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  const now = Date.now()
  const answer = await standing({ now })
  if (answer.failure) await report(answer.failure, answer.status === 200, now)

  response.setHeader('Cache-Control', answer.cache)
  response.status(answer.status).json(answer.body)
}
