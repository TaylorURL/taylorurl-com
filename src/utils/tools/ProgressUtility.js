// Google's page loads report no progress, so the bar shows the time passed and never reaches the end.

// Finish times measured from real runs: site reads in seconds, then the phone reading, then desktop.
export const STAGES = [
  { label: 'Reading what a crawler reads', doneBy: 6000 },
  { label: 'Checking the address answers one way', doneBy: 10_000 },
  { label: 'Loading your site the way a phone would', doneBy: 26_000 },
  { label: 'Loading it again the way a desktop would', doneBy: Infinity },
]

/** Redraw interval, short enough that the elapsed count ticks like a clock. */
export const TICK_MS = 250

/** A run is drawn on a minute, which most of them finish inside. */
export const MINUTE_MS = 60_000

/** How far along the scale the hand may get before the scale grows. */
const FURTHEST = 0.8

/**
 * How much time the scale shows. It grows with a slow run, so the hand never reaches the end.
 * @param {number} elapsed - Milliseconds since the run started.
 * @returns {number} Milliseconds from one end of the scale to the other.
 */
export function scaleOf(elapsed) {
  return Math.max(MINUTE_MS, elapsed / FURTHEST)
}

/**
 * Which stage is running, keyed on time.
 * @param {number} elapsed - Milliseconds since the run started.
 * @returns {number} Index into `STAGES`.
 */
export function stageAt(elapsed) {
  const reached = STAGES.findIndex(stage => elapsed < stage.doneBy)
  return reached === -1 ? STAGES.length - 1 : reached
}

/** The elapsed time as a reader reads a clock. */
export function clock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
