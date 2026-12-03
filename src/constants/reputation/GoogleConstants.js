/**
 * Held by id, not looked up: a listing search returns a similar-named business nearby,
 * and the service-area listing never appears in a Places text search.
 */

/** The listing, as the Business Profile manager links it. */
export const GOOGLE_PROFILE_URL = 'https://g.page/r/CTlYcg1CXgG7EAI'

/** The box a review is written in, which is the same address with `/review` on the end. */
export const GOOGLE_EVALUATE_URL = `${GOOGLE_PROFILE_URL}/review`

/** The same listing as the Places API names it. */
export const GOOGLE_PLACE_ID = 'ChIJsVuuSjvcFWEROVhyDUJeAbs'
