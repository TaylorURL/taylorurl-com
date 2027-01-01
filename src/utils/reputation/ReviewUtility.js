import { REVIEW_MARKS } from '../../constants/reputation/ReviewMarkConstants.js'
import { REVIEW_SOURCES, CLIENT_REVIEW_LIST } from '../../constants/reputation/ReviewConstants.js'

/**
 * @param {string} key A `REVIEW_SOURCES` key.
 * @returns {object | undefined} The network, or undefined for an unknown key.
 */
export function reviewSource(key) {
  return REVIEW_SOURCES.find(source => source.key === key)
}

/**
 * @param {'reads' | 'writes'} link Which address has to be there.
 * @returns {object[]} The networks that have it, in registry order.
 */
export function reviewSourcesWith(link) {
  return REVIEW_SOURCES.filter(source => source[link])
}

/**
 * @param {string} displayUrl The site the review would be about.
 * @returns {object | null} The review with `place`, or null when there is none.
 */
export function reviewFor(displayUrl) {
  return CLIENT_REVIEW_LIST.find(review => review.displayUrl === displayUrl) ?? null
}

/**
 * @param {string} displayUrl The site the review is about.
 * @returns {string | null} Path from the site root, or null where no mark was captured.
 */
export function reviewLogoSrc(displayUrl) {
  const mark = REVIEW_MARKS[displayUrl]
  return mark ? `/images/reviews/${mark}` : null
}
