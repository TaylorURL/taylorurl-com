import { PORTFOLIO_PROJECTS } from './portfolio.js'

/**
 * The reviews clients left on Trustpilot, held once.
 *
 * The home page shows them and the outreach message quotes them, and a review
 * edited in one place and not the other is a quote attributed to somebody who
 * did not write it. So both read this file, and neither keeps a copy.
 *
 * Each entry is keyed by the site the reviewer is talking about, which is the
 * same key the portfolio uses, so a card can put the words beside the work
 * without a second mapping to keep in step. `name` is the reviewer's display
 * name on Trustpilot rather than a legal name, because that is the name a
 * visitor checking the profile will find.
 *
 * Nothing is written here that was not published there. A quote that cannot be
 * found on the profile is worse than no quote at all, and the mark beside it
 * says it can be. `rating` is the star count the reviewer left, which the card
 * draws and the business node publishes, so the tiles on the page and the
 * number a crawler reads are the same fact rather than two.
 */
export const TRUSTPILOT_REVIEWS = {
  'baytowngokarts.com': {
    name: 'Bryan Venegas',
    business: 'Speedway 146',
    quote:
      'Taylor URL has been very professional and on time with all of our company website needs.',
    rating: 5,
  },
  'ccscaleservices.com': {
    name: 'cmy',
    business: 'Compound Industrial Scale Services',
    quote:
      "Trent did an amazing job setting up our website he has also been very helpful with getting the company setup on goggle. If you're looking for someone that pays attention to detail then you have found him.",
    rating: 5,
  },
  'tiretracker.app': {
    name: 'TireTracker',
    business: 'TireTracker',
    quote:
      'Brought my website to the level and also gives you tips along the way. He responds quickly to issues and doesnt rush thing.',
    rating: 5,
  },
}

/**
 * Where a reviewer trades, read from the portfolio entry for their site.
 *
 * A local business is placed by its city, which is the fact a reader nearby is
 * weighing. A studio product has no city to give, so it is placed by what it
 * does rather than being handed one it does not have.
 *
 * @param {string} displayUrl The site the review is about.
 * @returns {string} A city, or the sector for something with no city.
 */
export function reviewPlace(displayUrl) {
  const project = PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === displayUrl)
  const town = project?.town ?? project?.location?.split(',')[0].trim()
  if (town) return town
  return String(project?.tagline ?? '')
    .split('·')[0]
    .trim()
}

/** The reviews in the order the home page shows them. */
export const TRUSTPILOT_REVIEW_LIST = Object.entries(TRUSTPILOT_REVIEWS).map(
  ([displayUrl, review]) => ({ displayUrl, ...review, place: reviewPlace(displayUrl) })
)

/**
 * The review about one site, in the shape the card draws.
 *
 * A case study asks for the review of its own build, and most builds do not
 * have one. Nothing stands in for the ones that do not: an entry with no review
 * shows no review, because the alternative is a page implying somebody said
 * something about work they have never been asked about.
 *
 * It reads the list rather than the map so a card built from this and a card
 * built from the home page's row are the same object, `place` included.
 *
 * @param {string} displayUrl The site the review would be about.
 * @returns {object | null} The review, or null when nobody has left one.
 */
export function reviewFor(displayUrl) {
  return TRUSTPILOT_REVIEW_LIST.find(review => review.displayUrl === displayUrl) ?? null
}

/**
 * Where a reviewer's logo is committed, given the site it belongs to.
 *
 * The capture script writes to this path and the card reads from it, so a file
 * cannot land somewhere the page is not looking.
 *
 * @param {string} displayUrl The site the review is about.
 * @returns {string} Path from the site root.
 */
export function reviewLogoSrc(displayUrl) {
  return `/images/reviews/${displayUrl.replace(/[^a-z0-9]+/gi, '-')}.png`
}

export { TRUSTPILOT_EVALUATE_URL, TRUSTPILOT_PROFILE_URL } from './trustpilot.js'

/**
 * The Yelp listing, keyed on the name its page ends in the way Trustpilot's is
 * keyed on the domain. It is somewhere reviews are read rather than somewhere
 * they are asked for: Yelp suppresses reviews that were solicited and can
 * penalize a listing for the asking, so no address for leaving one is held
 * here.
 *
 * Yelp built the listing under Houston, so the key names a city that is not the
 * one the site claims. The key is the listing's own identifier rather than a
 * statement of where the work is, and Yelp redirects it to whatever the listing
 * is renamed to, so it survives the listing being corrected. The listing is
 * unclaimed, which is why it is absent from the `sameAs` in `index.html`.
 */
export const YELP_BUSINESS = 'taylor-url-houston'
export const YELP_PROFILE_URL = `https://www.yelp.com/biz/${YELP_BUSINESS}`

/**
 * The Google listing, and the box a review is written in.
 *
 * The short link is the one the Business Profile manager issues, so it names
 * the listing by its own id. What it replaces was a listing search, and a
 * search resolves to whatever Google decides is closest: the same query run
 * from a signed-out browser returned a warehouse a few miles up the road
 * trading under a similar name, carrying a review button of its own. A link
 * that lands on the wrong listing does not fail where anybody can see it. It
 * takes the review with it.
 *
 * The two addresses are one address with `/review` on the end, which opens the
 * write box rather than the profile it sits behind.
 *
 * A network with an empty address is dropped from the menu rather than drawn,
 * which is what keeps a row from pointing at a page that is not there.
 */
export const GOOGLE_PROFILE_URL = 'https://g.page/r/CTlYcg1CXgG7EAI'
export const GOOGLE_EVALUATE_URL = `${GOOGLE_PROFILE_URL}/review`
