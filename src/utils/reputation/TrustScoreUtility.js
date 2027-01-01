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
