import {
  BBB_SEAL_HEIGHT,
  BBB_SEAL_RADIUS,
  BBB_SEAL_SRC,
  BBB_SEAL_WIDTH,
  bbbAccredited,
} from './BBBConstants.js'

/**
 * Read by hand off each profile, because these networks offer no usable API.
 * Trustpilot is read live instead. `check-review-standings` fails on a reading older
 * than REVIEW_STANDING_MAX_AGE_DAYS. A zero is kept so an empty profile still has a date.
 */
export const REVIEW_STANDINGS = {
  // BBB publishes no score; the seal stands in for stars.
  bbb: {
    seal: bbbAccredited()
      ? {
          src: BBB_SEAL_SRC,
          width: BBB_SEAL_WIDTH,
          height: BBB_SEAL_HEIGHT,
          radius: BBB_SEAL_RADIUS,
        }
      : undefined,
    verdict: bbbAccredited() ? 'BBB Accredited Business' : undefined,
    reviewCount: 0,
    capturedAt: '2026-09-04',
  },
  google: { rating: 5, reviewCount: 2, capturedAt: '2026-09-04' },
  // Facebook collects recommendations, so there is no rating.
  facebook: { reviewCount: 2, capturedAt: '2026-09-04' },
}

/** How old a hand-read standing may be before the check refuses it. */
export const REVIEW_STANDING_MAX_AGE_DAYS = 180

/**
 * Shared by the badge and the check so both agree on what can be shown.
 *
 * @param {object | undefined} standing An entry from `REVIEW_STANDINGS`, or the
 *   live Trustpilot reading in the same shape.
 * @returns {boolean} True when there is a seal or at least one review.
 */
export function standingShows(standing) {
  if (!standing) return false
  if (standing.seal) return true
  return standing.reviewCount > 0
}

/**
 * @param {string} key A `REVIEW_SOURCES` key.
 * @returns {object | null} The standing with its key, or null when there is nothing to show.
 */
export function committedStanding(key) {
  const standing = REVIEW_STANDINGS[key]
  return standingShows(standing) ? { key, ...standing } : null
}
