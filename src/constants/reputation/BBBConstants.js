/**
 * A BBB profile is not accreditation: BBB lists businesses unasked. Accreditation is
 * tied to holding the seal file, which BBB issues only to accredited businesses.
 */

/** The Business Profile BBB publishes for this business. */
export const BBB_PROFILE_URL =
  'https://www.bbb.org/us/tx/houston/profile/web-design/taylorurl-web-development-0915-90077696'

/** The box a customer review is written in, off the profile. */
export const BBB_EVALUATE_URL = `${BBB_PROFILE_URL}/leave-a-review`

/**
 * Self-hosted, not hotlinked, so no third party sees every page view. BBB requires the
 * artwork unaltered. `/images/` is cached immutable, so a new lockup needs a new path.
 */
export const BBB_SEAL_SRC = '/images/bbb-accredited-business-black.png'

/** The seal artwork's own proportions, so the footer reserves its box. */
export const BBB_SEAL_WIDTH = 384
export const BBB_SEAL_HEIGHT = 137

/** Corner radius in the artwork's own pixels; scale it against BBB_SEAL_WIDTH. */
export const BBB_SEAL_RADIUS = 9

/**
 * Whether this business may call itself BBB Accredited.
 *
 * @returns {boolean} True while the seal BBB issues for it is held.
 */
export function bbbAccredited() {
  return Boolean(BBB_SEAL_SRC)
}
