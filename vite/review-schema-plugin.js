import {
  BUSINESS_AGGREGATE_RATING,
  BUSINESS_ID,
  BUSINESS_REVIEWS,
} from '../src/app/constants/seo.js'

const LD_JSON = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g

/**
 * Puts the Trustpilot rating and the quoted reviews on the business node.
 *
 * The rating has to be in the HTML that is served. A crawler does not run the
 * fetch the badge makes, so the live endpoint reaches a visitor and nothing
 * else; the committed standing is the reading that can be there before anyone
 * asks for the page. Writing it into `index.html` by hand would put the same
 * number in two files and let one of them drift, which is why the node here
 * carries the identity and this carries the score.
 *
 * The prerender reuses this file's `<head>` for every route, so the node lands
 * on all of them from the one transform.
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

  // A build that quietly shipped the node without its rating would look exactly
  // like one that shipped it, and the only place the difference shows is a
  // search result weeks later.
  if (!found) throw new Error(`No JSON-LD node with @id ${BUSINESS_ID} in index.html`)
  return out
}

export default function reviewSchemaPlugin() {
  return {
    name: 'taylorurl-review-schema',
    transformIndexHtml: {
      order: 'pre',
      handler: withBusinessRating,
    },
  }
}
