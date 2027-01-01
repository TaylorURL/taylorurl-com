/** Build-time only: nothing on the browser path may import this, or the reviews ship in every page's bundle. */

import { CLIENT_REVIEW_LIST } from '../reputation/ReviewConstants.js'
import { reviewSource } from '../../utils/reputation/ReviewUtility.js'
import { TRUSTPILOT_STANDING } from '../reputation/TrustpilotStandingConstants.js'

/**
 * Read from the committed standing, not /api/trustpilot, because this is baked into the HTML at build time.
 * `ratingCount` is Trustpilot's total ratings, not the number of reviews quoted below.
 */
export const BUSINESS_AGGREGATE_RATING = {
  '@type': 'AggregateRating',
  ratingValue: TRUSTPILOT_STANDING.rating,
  bestRating: 5,
  worstRating: 1,
  ratingCount: TRUSTPILOT_STANDING.reviewCount,
}

/**
 * Each review names its network as publisher, or it reads as written on this site. No `itemReviewed`
 * (it nests in the business node), and no `reviewRating` where the network gives no score.
 */
export const BUSINESS_REVIEWS = CLIENT_REVIEW_LIST.map(review => ({
  '@type': 'Review',
  author: { '@type': 'Person', name: review.name },
  ...(typeof review.rating === 'number' && {
    reviewRating: {
      '@type': 'Rating',
      ratingValue: review.rating,
      bestRating: 5,
      worstRating: 1,
    },
  }),
  reviewBody: review.quote,
  publisher: { '@type': 'Organization', ...reviewSource(review.source).publisher },
}))
