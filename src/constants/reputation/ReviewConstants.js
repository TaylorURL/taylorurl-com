import { BBB_EVALUATE_URL, BBB_PROFILE_URL } from './BBBConstants.js'
import { bbbAccredited } from '../../utils/reputation/BBBUtility.js'
import { FACEBOOK_PAGE_URL } from './FacebookConstants.js'
import { GOOGLE_EVALUATE_URL, GOOGLE_PROFILE_URL } from './GoogleConstants.js'
import { TRUSTPILOT_EVALUATE_URL, TRUSTPILOT_PROFILE_URL } from './TrustpilotConstants.js'
import { reviewPlace } from '../../utils/reputation/ReviewPlaceUtility.js'

const FACEBOOK_REVIEWS_URL = `${FACEBOOK_PAGE_URL}&sk=reviews`

// Every network the business is reviewed on, in display order. BBB wording follows
// bbbAccredited() so the site never claims accreditation it lacks.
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

// Keyed by the portfolio's displayUrl. Quotes match the published review word for word, and
// `rating` is left out where the network has none; never fill one in.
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

/** Marked pure so bundlers can drop this file, and the portfolio with it, from pages that don't use it. */
export const CLIENT_REVIEW_LIST = /*#__PURE__*/ Object.entries(CLIENT_REVIEWS).map(
  ([displayUrl, review]) => ({
    displayUrl,
    ...review,
    place: reviewPlace(displayUrl),
  })
)
