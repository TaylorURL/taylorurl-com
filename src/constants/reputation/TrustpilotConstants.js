/**
 * The profile page sits behind a WAF that 403s every non-browser request; the
 * TrustBox data endpoint is public, keyless and outside it, but keyed by business unit.
 */

const TRUSTPILOT_DOMAIN = 'taylorurl.com'
export const TRUSTPILOT_PROFILE_URL = `https://www.trustpilot.com/review/${TRUSTPILOT_DOMAIN}`
export const TRUSTPILOT_EVALUATE_URL = `https://www.trustpilot.com/evaluate/${TRUSTPILOT_DOMAIN}`

/** The profile's own id, as it appears in the asset URLs on the profile page. */
export const TRUSTPILOT_BUSINESS_UNIT_ID = '6a333a31deb2e4ff01db2e3b'

/** The only TrustBox the free plan may read; its payload carries the full aggregate. */
export const TRUSTPILOT_TRUSTBOX_ID = '56278e9abfbbba0bdcd568bc'

export const TRUSTPILOT_DATA_URL =
  `https://widget.trustpilot.com/trustbox-data/${TRUSTPILOT_TRUSTBOX_ID}` +
  `?businessUnitId=${TRUSTPILOT_BUSINESS_UNIT_ID}&locale=en-US`

/** Lowest bound first. Only used when the live payload arrives without a label. */
const TRUSTSCORE_BANDS = [
  { min: 4.3, label: 'Excellent' },
  { min: 3.5, label: 'Great' },
  { min: 2.7, label: 'Average' },
  { min: 1.9, label: 'Poor' },
  { min: 0, label: 'Bad' },
]

/**
 * @param {number} score A trust score out of five.
 * @returns {string} The band the score falls in.
 */
export function trustScoreLabel(score) {
  return TRUSTSCORE_BANDS.find(({ min }) => score >= min)?.label ?? ''
}
