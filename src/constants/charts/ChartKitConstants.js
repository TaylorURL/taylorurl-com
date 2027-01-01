import { CHART_HEIGHT } from '../console/ConsoleTokenConstants'
import { compactCount } from '../../utils/analytics/AnalyticsFormatUtility'

/** Shared chart settings, kept out of the tooltip file so this one exports no component. */

export const AXIS = {
  fontSize: 14,
  fill: 'var(--paper-ink-soft)',
  // Recharts measures ticks from `style` alone, on the body, so the face is named here too.
  style: {
    fontFamily: "'Radio Canada Big', 'Radio Canada Fallback', sans-serif",
    fontSize: '14px',
  },
}

export const GRID = 'var(--paper-hairline)'

/** The base line and the cursor, which have to stand out from the grid. */
export const EDGE = 'var(--paper-ink-ghost)'

/**
 * The side axis of a chart that counts: whole figures only, shortened past a
 * thousand, and as wide as its widest tick.
 */
export const COUNT_AXIS = {
  tick: AXIS,
  tickLine: false,
  axisLine: false,
  width: 'auto',
  tickFormatter: compactCount,
  allowDecimals: false,
}

/** Off: charts re-read their data on a timer, and animating every read would never let them sit still. */
export const ANIMATE = false

/** The chart's own inset: the box has no padding, so without it ticks touch or cross the card edge. */
export const CHART_INSET = 12

export { CHART_HEIGHT }
