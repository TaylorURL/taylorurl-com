import {
  BUSINESS_AGGREGATE_RATING,
  BUSINESS_REVIEWS,
} from '../../../src/constants/seo/BusinessSchemaConstants.js'
import { BUSINESS_ID } from '../../../src/constants/seo/SEOConstants.js'
import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

const LD_JSON = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g

/**
 * Adds the Trustpilot rating and reviews to the business JSON-LD node. Crawlers do not run the badge's fetch,
 * so the rating must be in the served HTML. Throws if the node is missing.
 *
 * @param {string} html The page source.
 * @returns {string} The same page, with the business node scored.
 */
export function withBusinessRating(html) {
  let found = false
  const out = html.replace(LD_JSON, (whole, body) => {
    let node
    try {
      node = JSON.parse(body)
    } catch {
      return whole
    }
    if (node['@id'] !== BUSINESS_ID) return whole
    found = true
    return `<script type="application/ld+json">${JSON.stringify({
      ...node,
      aggregateRating: BUSINESS_AGGREGATE_RATING,
      review: BUSINESS_REVIEWS,
    })}</script>`
  })

  // Without this throw, a missing rating would only show up in search results weeks later.
  if (!found) throw new Error(`No JSON-LD node with @id ${BUSINESS_ID} in index.html`)
  return out
}

export default function reviewSchemaPlugin() {
  // Reads the same flag the head plugin uses to cut the business node, so a site without one is not refused.
  if (!SITE.reviews) {
    return { name: 'taylorurl-review-schema' }
  }

  return {
    name: 'taylorurl-review-schema',
    transformIndexHtml: {
      order: 'pre',
      handler: html => withBusinessRating(html),
    },
  }
}
