import { CHART_HEIGHT } from '../console/ConsoleTokenConstants'
import { compactCount } from '../../utils/analytics/AnalyticsFormatUtility'

/** Shared chart settings, kept out of the tooltip file so this one exports no component. */

// The mono class keeps ticks on the same face as the figures beside the chart.
export const AXIS = {
  fontSize: 10,
  className: 'font-mono',
  fill: 'var(--paper-ink-soft)',
  // Recharts measures ticks from `style` alone; without this, labels wrap for no reason.
  style: { fontSize: '10px' },
}

export const GRID = 'var(--paper-hairline)'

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

/** One bar weight, so charts on one screen match. */
export const BAR_SIZE = 11

// The second slot is the accent's hover step, so it is held to the end, away from the accent.
const SERIES_ORDER = [1, 3, 4, 5, 6, 7, 2]
const SERIES_COLORS = SERIES_ORDER.map(step => `var(--series-${step})`)

export function seriesColor(index) {
  return SERIES_COLORS[index % SERIES_COLORS.length]
}

/** With `fill` the chart fills its card; without it, the token's fixed height (phones). */
export function frame(fill, height) {
  return fill ? { className: 'h-full min-h-0 w-full' } : { style: { height } }
}

/** The chart's own inset: the box has no padding, so without it ticks touch or cross the card edge. */
export const CHART_INSET = 12

export { CHART_HEIGHT }
