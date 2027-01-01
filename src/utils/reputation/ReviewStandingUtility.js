import { REVIEW_STANDINGS } from '../../constants/reputation/ReviewStandingConstants.js'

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
