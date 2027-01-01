// `observed` is the figure from the frames' own trace; `by` names the simulated figure quoted beside the strip.
// Speed Index is used only when the report has no LCP.
export const MARKS = [
  { by: 'largest_contentful_paint', observed: 'observedLargestContentfulPaint' },
  { by: 'speed_index', observed: 'observedSpeedIndex' },
]

/** Lighthouse puts a non-breaking space between a number and its unit. */
const UNIT_SPACE = ' '

/** A time in whole milliseconds, or null when it is not one. */
export function millis(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null
}

/** Formats milliseconds as seconds, like the report does. */
export function frameTime(ms) {
  return `${(ms / 1000).toFixed(1)}${UNIT_SPACE}s`
}

/**
 * The strip as the page draws it, or null if the row has none. Each frame is blank, painting,
 * usable or painted; `phoneAt` is the figure already shown in the metrics list.
 * @param {object|null} stored The row's `filmstrip`.
 * @param {object} [metrics] The row's `audit_raw.metrics`.
 * @returns {object|null}
 */
export function filmstripFor(stored, metrics = {}) {
  const frames = Array.isArray(stored?.frames)
    ? stored.frames.filter(frame => millis(frame?.at) !== null && typeof frame?.src === 'string')
    : []
  if (!frames.length) return null

  const painted = millis(stored.painted)
  const usable = millis(stored.usable)
  const by = MARKS.some(entry => entry.by === stored.usable_by) ? stored.usable_by : null
  const marked = usable === null || !by ? -1 : frames.findIndex(frame => frame.at >= usable)

  const phaseOf = (frame, index) => {
    if (painted !== null && frame.at < painted) return 'blank'
    if (marked === -1) return 'painted'
    return index >= marked ? 'usable' : 'painting'
  }

  return {
    frames: frames.map((frame, index) => ({
      at: frame.at,
      time: frameTime(frame.at),
      src: frame.src,
      phase: phaseOf(frame, index),
      marked: index === marked,
    })),
    width: millis(stored.width) || null,
    height: millis(stored.height) || null,
    mark: marked === -1 ? null : by,
    phoneAt: marked === -1 ? null : (metrics?.[by]?.display ?? null),
  }
}
