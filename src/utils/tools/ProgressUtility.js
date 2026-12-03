// Google's page loads report no progress, so the bar is an estimate that never reaches the end on its own.

// Finish times measured from real runs: site reads in seconds, then the phone reading, then desktop.
export const STAGES = [
  { label: 'Reading what a crawler reads', doneBy: 6000 },
  { label: 'Checking the address answers one way', doneBy: 10_000 },
  { label: 'Loading your site the way a phone would', doneBy: 26_000 },
  { label: 'Loading it again the way a desktop would', doneBy: Infinity },
]

/** Typical run length in milliseconds; sets the bar's pace only. */
export const TYPICAL_MS = 45_000

/** Redraw interval, short enough that the elapsed count ticks like a clock. */
export const TICK_MS = 250

/**
 * How full to draw the bar; never reaches 1 so a slow run still shows movement.
 * @param {number} elapsed - Milliseconds since the run started.
 * @returns {number} A share between 0 and 1, exclusive of 1.
 */
export function creep(elapsed) {
  return 1 - Math.exp(-Math.max(0, elapsed) / (TYPICAL_MS / 1.6))
}

/**
 * Which stage is running, keyed on time, not bar fill: the eased bar skips short stages.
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
