const WHITE = 'var(--console-white)'
const NAVY = 'var(--console-navy)'

/** The colours the busiest sites take on the board, each with the ink that reads on it. */
export const SERIES = [
  { color: 'var(--series-1)', ink: WHITE },
  { color: 'var(--series-2)', ink: WHITE },
  { color: 'var(--series-3)', ink: NAVY },
  { color: 'var(--series-4)', ink: WHITE },
  { color: 'var(--series-5)', ink: NAVY },
]

/** Every site past those, together. */
export const SERIES_REST = { color: 'var(--series-rest)', ink: NAVY }
