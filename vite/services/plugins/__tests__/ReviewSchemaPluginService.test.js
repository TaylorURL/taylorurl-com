// Checks the business JSON-LD: the rating matches the saved Trustpilot standing, and the identity
// fields are unchanged. Run: npm run check:review-schema
import { readFileSync } from 'node:fs'
import { withBusinessRating } from '../ReviewSchemaPluginService.js'
import { BUSINESS_ID } from '../../../../src/constants/seo/SEOConstants.js'
import { CLIENT_REVIEWS } from '../../../../src/constants/reputation/ReviewConstants.js'
import { reviewSource } from '../../../../src/utils/reputation/ReviewUtility.js'
import { TRUSTPILOT_STANDING } from '../../../../src/constants/reputation/TrustpilotStandingConstants.js'
import { withSiteHead } from '../SiteHeadPluginService.js'
import { fail, finish, is } from '../../../../scripts/harness/CheckRunnerService.js'

const LD_JSON = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g

/** Every JSON-LD node in a page, in the order the page carries them. */
function nodesIn(html) {
  return [...html.matchAll(LD_JSON)].map(([, body]) => JSON.parse(body))
}

// index.html holds site tokens and fences (one inside JSON-LD), so the transform output is checked, not the raw file.
const page = withSiteHead(readFileSync(new URL('../../../../index.html', import.meta.url), 'utf8'))
const before = nodesIn(page).find(node => node['@id'] === BUSINESS_ID)
if (!before) {
  fail(`index.html carries no JSON-LD node with @id ${BUSINESS_ID}`)
  process.exit(1)
}

const served = nodesIn(withBusinessRating(page))
const business = served.filter(node => node['@id'] === BUSINESS_ID)
is('the built page', business.length, 1)
const node = business[0]

for (const [key, value] of Object.entries(before)) {
  const after = JSON.stringify(node[key])
  if (after !== JSON.stringify(value)) fail(`the transform changed ${key}: now ${after}`)
}

// The Yelp listing is left out of sameAs on purpose: unclaimed and filed under the wrong city.
const vouchedFor = JSON.stringify(node.sameAs ?? [])
if (vouchedFor.includes('yelp.com')) {
  fail('sameAs names the Yelp listing, which is unclaimed')
}

const rating = node.aggregateRating
if (!rating) {
  fail('the business node carries no aggregateRating')
} else {
  is('aggregateRating: @type', rating['@type'], 'AggregateRating')
  is('aggregateRating: ratingValue', rating.ratingValue, TRUSTPILOT_STANDING.rating)
  is('aggregateRating: ratingCount', rating.ratingCount, TRUSTPILOT_STANDING.reviewCount)
  is('aggregateRating: bestRating', rating.bestRating, 5)
  is('aggregateRating: worstRating', rating.worstRating, 1)

  // Google ignores the node unless the count is a whole number above zero.
  if (!Number.isInteger(rating.ratingCount) || rating.ratingCount < 1) {
    fail(`aggregateRating: ratingCount ${rating.ratingCount} is not a count`)
  }
  if (!(rating.ratingValue > 0 && rating.ratingValue <= rating.bestRating)) {
    fail(`aggregateRating: ratingValue ${rating.ratingValue} is outside the scale`)
  }
}

const AGGREGATE_SOURCE = 'trustpilot'

const held = Object.values(CLIENT_REVIEWS)
const reviews = node.review ?? []
is('the review nodes', reviews.length, held.length)

// The aggregate is one network's score, so only that network's reviews may be quoted against it.
const inAggregate = held.filter(review => review.source === AGGREGATE_SOURCE).length
if (rating && inAggregate > rating.ratingCount) {
  fail(
    `${inAggregate} ${AGGREGATE_SOURCE} reviews published against a count of ${rating.ratingCount}`
  )
}

reviews.forEach((review, index) => {
  const source = held[index]
  const where = `review ${index + 1} (${source?.name ?? 'unheld'})`
  is(`${where}: @type`, review['@type'], 'Review')
  is(`${where}: author`, review.author?.name, source?.name)
  is(`${where}: author type`, review.author?.['@type'], 'Person')

  is(`${where}: reviewBody`, review.reviewBody, source?.quote)

  // Networks without scores (Facebook recommendations) must publish no rating.
  const stars = review.reviewRating
  if (typeof source?.rating === 'number') {
    is(`${where}: reviewRating type`, stars?.['@type'], 'Rating')
    is(`${where}: ratingValue`, stars?.ratingValue, source.rating)
    is(`${where}: bestRating`, stars?.bestRating, 5)
    is(`${where}: worstRating`, stars?.worstRating, 1)
    if (!(stars?.ratingValue >= 1 && stars.ratingValue <= 5)) {
      fail(`${where}: ratingValue ${stars?.ratingValue} is outside the five-star scale`)
    }
  } else if (stars) {
    fail(`${where}: publishes a rating for a review that was left without one`)
  }

  // Publisher comes from the source registry; without it the review reads as left on this site.
  const network = reviewSource(source?.source)
  if (!network) fail(`${where}: names a network no registry entry holds`)
  is(`${where}: publisher`, review.publisher?.name, network?.publisher.name)
  is(`${where}: publisher url`, review.publisher?.url, network?.publisher.url)

  // Naming the parent again points the review back at itself.
  if (review.itemReviewed) fail(`${where}: names an itemReviewed inside the item it reviews`)
})

// Without a star count Google drops the review.
for (const [displayUrl, review] of Object.entries(CLIENT_REVIEWS)) {
  // Either a score, or a network that names its own word instead (endorses).
  if (!Number.isFinite(review.rating) && !reviewSource(review.source)?.endorses) {
    fail(`${displayUrl}: the held review has no rating and its network collects one`)
  }
  if (!review.quote?.trim()) fail(`${displayUrl}: the held review has no quote`)
  if (!review.name?.trim()) fail(`${displayUrl}: the held review has no author`)
  if (!reviewSource(review.source)) {
    fail(`${displayUrl}: the held review names no network the registry holds`)
  }
}

const card = readFileSync(
  new URL('../../../../src/components/reviews/ClientTestimonialCard.jsx', import.meta.url),
  'utf8'
)
if (!/<ReviewStars\s+rating=\{review\.rating\}\s+source=\{review\.source\}/.test(card)) {
  fail('the testimonial card draws its stars from something other than the review it shows')
}
// With no rating passed the card falls back to five stars, so the branch must exist.
if (!/typeof review\.rating === 'number' \?/.test(card)) {
  fail('the testimonial card draws stars without first checking the review carries a rating')
}

// The home page must take its quotes and scores from the held reviews, or the site shows two star counts.
const homeReviews = readFileSync(
  new URL('../../../../src/views/home/parts/Reviews.jsx', import.meta.url),
  'utf8'
)
const ownerQuote = readFileSync(
  new URL('../../../../src/components/reviews/OwnerQuote.jsx', import.meta.url),
  'utf8'
)
if (
  !/import \{[^}]*\breviewFor\b[^}]*\} from '@utils\/reputation\/ReviewUtility'/.test(
    homeReviews
  ) ||
  !/<OwnerQuote key=\{host\} review=\{reviewFor\(host\)\} \/>/.test(homeReviews) ||
  !/\{review\.quote\}/.test(ownerQuote)
) {
  fail('the home page quotes a review that is not read from the held reviews')
}
const verdict = readFileSync(
  new URL('../../../../src/components/reviews/ReviewVerdict.jsx', import.meta.url),
  'utf8'
)
if (
  !/<ReviewVerdict review=\{review\} \/>/.test(ownerQuote) ||
  !/rated = typeof review\.rating === 'number'/.test(verdict) ||
  !/rated\s*\?\s*`\$\{review\.rating\} out of 5/.test(verdict) ||
  !/\{rated && <ReviewStars rating=\{review\.rating\} source=\{review\.source\}/.test(verdict)
) {
  fail("the home page's quote draws a score that is not the review's own")
}
for (const page of ['views/portfolio/CaseStudyView.jsx']) {
  const source = readFileSync(new URL(`../../../../src/${page}`, import.meta.url), 'utf8')
  if (
    !/import ClientTestimonialCard from '@components\/reviews\/ClientTestimonialCard'/.test(source)
  ) {
    fail(`${page}: draws a review from a card of its own rather than the shared one`)
  }
  if (/<(Trustpilot|Review)Stars/.test(source)) {
    fail(`${page}: draws review stars itself rather than through the shared card`)
  }
}

// A page with no business node must stop the build.
let refused = false
try {
  withBusinessRating('<html><head></head><body></body></html>')
} catch {
  refused = true
}
if (!refused) fail('the transform accepted a page with no business node')

await finish()

console.log(
  `Business node publishes ${rating.ratingValue}/5 from ${rating.ratingCount} ratings ` +
    `and ${reviews.length} reviews, each word for word from the profile`
)
