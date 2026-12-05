/**
 * The local-SEO constants the service pages publish.
 *
 * `SITE_URL` is the canonical origin, with no trailing slash, so a path can be
 * appended to it directly.
 *
 * `SERVICE_AREAS` is the short list of cities the service pages name as primary
 * markets, in the `areaServed` of their JSON-LD as well as on the page. It is a
 * different list from `SERVICE_TOWNS` in `@data/areas`, which is the set of
 * towns the footer names and `/areas` builds a page for. A place belongs here
 * when the work reaches it, and there when it also carries enough of its own to
 * fill a page, so the two overlap without matching.
 */

import { TRUSTPILOT_REVIEW_LIST } from '../data/reviews.js'
import { TRUSTPILOT_STANDING } from '../data/trustpilot-standing.js'

export const SITE_URL = 'https://www.taylorurl.com'
export const BUSINESS_ID = `${SITE_URL}/#business`

export const SERVICE_AREAS = [
  'Baytown',
  'Highlands',
  'Mont Belvieu',
  'Channelview',
  'Crosby',
  'La Porte',
  'Deer Park',
  'Pasadena',
  'East Houston',
  'Houston',
]

/**
 * The same cities in the shape a JSON-LD `areaServed` takes, built once here
 * rather than in every page that publishes a service.
 */
export const AREA_SERVED = SERVICE_AREAS.map(name => ({
  '@type': 'City',
  name,
  containedInPlace: { '@type': 'State', name: 'Texas' },
}))

/**
 * Build a BreadcrumbList JSON-LD node from an ordered crumb list.
 * Each crumb is `{ name, path }`; the final crumb represents the current page.
 */
export function breadcrumbSchema(crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: `${SITE_URL}${crumb.path}`,
    })),
  }
}

/**
 * The Trustpilot standing, in the shape the business node publishes it.
 *
 * Read from the committed standing rather than from `/api/trustpilot`, because
 * this is baked into the HTML at build time and a crawler reading the served
 * page never runs the fetch the badge makes. `npm run refresh:trustpilot`
 * moves both at once.
 *
 * `ratingCount` is how many ratings stand behind the score, which is what
 * Trustpilot's total counts. It is deliberately not the number of reviews
 * quoted below: those are a subset of the profile, and a count that matched
 * them would understate what the score is drawn from.
 */
export const BUSINESS_AGGREGATE_RATING = {
  '@type': 'AggregateRating',
  ratingValue: TRUSTPILOT_STANDING.rating,
  bestRating: 5,
  worstRating: 1,
  ratingCount: TRUSTPILOT_STANDING.reviewCount,
}

/**
 * The reviews the home page quotes, as review nodes on the business.
 *
 * Each carries the words and the star count as they stand on Trustpilot, and
 * names Trustpilot as the publisher: a review node with no publisher reads as
 * one written on this site, which is a different claim from the one the page
 * makes beside it.
 *
 * There is no `itemReviewed`. These nest inside the business node, which is
 * the item, and naming it again points each node back at its own parent.
 */
export const BUSINESS_REVIEWS = TRUSTPILOT_REVIEW_LIST.map(review => ({
  '@type': 'Review',
  author: { '@type': 'Person', name: review.name },
  reviewRating: {
    '@type': 'Rating',
    ratingValue: review.rating,
    bestRating: 5,
    worstRating: 1,
  },
  reviewBody: review.quote,
  publisher: {
    '@type': 'Organization',
    name: 'Trustpilot',
    url: 'https://www.trustpilot.com',
  },
}))
