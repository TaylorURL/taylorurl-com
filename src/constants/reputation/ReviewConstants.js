import { PORTFOLIO_PROJECTS } from '../portfolio/PortfolioConstants.js'
import { BBB_EVALUATE_URL, BBB_PROFILE_URL, bbbAccredited } from './BBBConstants.js'
import { FACEBOOK_PAGE_URL } from './FacebookConstants.js'
import { GOOGLE_EVALUATE_URL, GOOGLE_PROFILE_URL } from './GoogleConstants.js'
import { REVIEW_MARKS } from './ReviewMarkConstants.js'
import { TRUSTPILOT_EVALUATE_URL, TRUSTPILOT_PROFILE_URL } from './TrustpilotConstants.js'

const FACEBOOK_REVIEWS_URL = `${FACEBOOK_PAGE_URL}&sk=reviews`

/**
 * Every network the business is reviewed on. Order is display order. `reads` and
 * `writes` may be empty, and an empty one draws nothing. BBB wording follows
 * bbbAccredited() so the site never claims accreditation it lacks.
 */
export const REVIEW_SOURCES = [
  {
    key: 'bbb',
    label: 'BBB',
    longLabel: bbbAccredited() ? 'BBB Accredited Business' : 'Rated by BBB',
    reads: BBB_PROFILE_URL,
    writes: BBB_EVALUATE_URL,
    holds: bbbAccredited()
      ? 'The accreditation, and every review and complaint filed under it.'
      : 'The BBB rating, and every review and complaint filed under it.',
    featureLine: bbbAccredited()
      ? 'Accredited, and held to the standards that go with it.'
      : 'The rating BBB publishes, and what customers filed under it.',
    publisher: { name: 'Better Business Bureau', url: 'https://www.bbb.org' },
  },
  {
    key: 'trustpilot',
    label: 'Trustpilot',
    longLabel: 'Rated on Trustpilot',
    reads: TRUSTPILOT_PROFILE_URL,
    writes: TRUSTPILOT_EVALUATE_URL,
    holds: 'Every review clients have left, in their own words.',
    featureLine: 'Reviews from the businesses these sites were built for.',
    publisher: { name: 'Trustpilot', url: 'https://www.trustpilot.com' },
  },
  {
    key: 'google',
    label: 'Google',
    longLabel: 'Reviewed on Google',
    reads: GOOGLE_PROFILE_URL,
    writes: GOOGLE_EVALUATE_URL,
    holds: 'Ratings on the Google listing, as customers left them.',
    featureLine: 'Ratings left on the listing by people searching nearby.',
    publisher: { name: 'Google', url: 'https://www.google.com/maps' },
  },
  {
    key: 'facebook',
    label: 'Facebook',
    longLabel: 'Recommended on Facebook',
    reads: FACEBOOK_REVIEWS_URL,
    writes: FACEBOOK_REVIEWS_URL,
    holds: 'Recommendations left on the page.',
    // Facebook collects recommendations, not star ratings.
    endorses: 'Recommends',
    featureLine: 'Recommendations left on the page by the people who read it.',
    publisher: { name: 'Facebook', url: 'https://www.facebook.com' },
  },
]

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
 * Keyed by the portfolio's displayUrl. Quotes must match the published review word for
 * word. `rating` is left out where the network has none (Facebook); never fill one in.
 * Order alternates networks on purpose so a row of cards does not look one-sourced.
 */
export const CLIENT_REVIEWS = {
  'baytowngokarts.com': {
    name: 'Bryan Venegas',
    business: 'Speedway 146',
    quote:
      'Taylor URL has been very professional and on time with all of our company website needs.',
    rating: 5,
    source: 'trustpilot',
  },
  'djrxexcellence.com': {
    name: 'Dylan Jordan',
    business: 'Dylan Jordan Real Estate',
    quote:
      'Exceptional performance and development when it comes to the quality of these websites. ' +
      'Will definitely be taking care of any and all of my website needs from here on out',
    rating: 5,
    source: 'google',
  },
  'ccscaleservices.com': {
    name: 'cmy',
    business: 'Compound Industrial Scale Services',
    quote:
      "Trent did an amazing job setting up our website he has also been very helpful with getting the company setup on goggle. If you're looking for someone that pays attention to detail then you have found him.",
    rating: 5,
    source: 'trustpilot',
  },
  'rootriseholdings.com': {
    name: 'Pedro',
    business: 'RootRise Holdings',
    quote:
      'Trenton did an amazing job with my project. He honestly exceeded my expectations and took ' +
      'my original idea much further than I imagined. I really appreciate the time, effort, ' +
      'communication, and attention he put into everything. I\u2019m very grateful for the work ' +
      'he\u2019s done and I definitely recommend him.',
    source: 'facebook',
  },
  'tiretracker.app': {
    name: 'TireTracker',
    business: 'TireTracker',
    quote:
      'Brought my website to the level and also gives you tips along the way. He responds quickly to issues and doesnt rush thing.',
    rating: 5,
    source: 'trustpilot',
  },
}

/** City from the portfolio entry, or the tagline's sector for a product with no city. */
function reviewPlace(displayUrl) {
  const project = PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === displayUrl)
  const town = project?.town ?? project?.location?.split(',')[0].trim()
  if (town) return town
  return String(project?.tagline ?? '')
    .split('·')[0]
    .trim()
}

/** Marked pure so bundlers can drop this file, and the portfolio with it, from pages that don't use it. */
export const CLIENT_REVIEW_LIST = /*#__PURE__*/ Object.entries(CLIENT_REVIEWS).map(
  ([displayUrl, review]) => ({
    displayUrl,
    ...review,
    place: reviewPlace(displayUrl),
  })
)

/** Marked pure for the same reason as CLIENT_REVIEW_LIST. */
export const QUOTED_SOURCES = /*#__PURE__*/ REVIEW_SOURCES.filter(source =>
  CLIENT_REVIEW_LIST.some(review => review.source === source.key)
)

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
