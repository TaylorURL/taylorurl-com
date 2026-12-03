import { MarkBbb, MarkFacebook, MarkGoogle, MarkTrustpilot } from '@components/marks/BrandMarks'

/** Marks and colours for each review network, keyed like `REVIEW_SOURCES`. The registry holds none because plain node reads it. */
const REVIEW_SOURCE_DRAWING = {
  bbb: { mark: MarkBbb, ink: 'var(--bbb-blue)', fill: 'var(--bbb-fill)' },
  trustpilot: { mark: MarkTrustpilot, ink: 'var(--tp-ink)', fill: 'var(--tp-fill)' },
  google: {
    mark: MarkGoogle,
    ink: 'var(--google-blue)',
    stars: 'var(--google-gold)',
    fill: 'var(--google-blue)',
  },
  facebook: { mark: MarkFacebook, ink: 'var(--fb-blue)', fill: 'var(--fb-blue)' },
}

export const REVIEW_SOURCE_MARKS = Object.fromEntries(
  Object.entries(REVIEW_SOURCE_DRAWING).map(([key, drawing]) => [key, drawing.mark])
)

/**
 * The mark for one network.
 *
 * @param {string} key A `REVIEW_SOURCES` key.
 * @returns {Function | undefined} The mark, or nothing for a key with no glyph.
 */
export function reviewSourceMark(key) {
  return REVIEW_SOURCE_DRAWING[key]?.mark
}

/**
 * The colour a network's own type and rating are set in.
 * Falls back to the page accent for a network with no colour.
 *
 * @param {string} key A `REVIEW_SOURCES` key.
 * @returns {string} A CSS colour.
 */
export function reviewSourceInk(key) {
  return REVIEW_SOURCE_DRAWING[key]?.ink ?? 'var(--accent)'
}

/**
 * The colour a network fills one of its own rating stars with, which is not
 * always the colour it sets its name in.
 *
 * @param {string} key A `REVIEW_SOURCES` key.
 * @returns {string} A CSS colour.
 */
export function reviewSourceStarInk(key) {
  const drawing = REVIEW_SOURCE_DRAWING[key]
  return drawing?.stars ?? drawing?.ink ?? 'var(--accent)'
}

/**
 * The colour a filled button in a network's name is set in.
 *
 * @param {string} key A `REVIEW_SOURCES` key.
 * @returns {string} A CSS colour that carries white type.
 */
export function reviewSourceFill(key) {
  return REVIEW_SOURCE_DRAWING[key]?.fill ?? 'var(--accent)'
}
