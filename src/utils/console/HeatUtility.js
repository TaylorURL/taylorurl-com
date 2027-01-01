import { clockIn } from '../../../lib/utils/time/ZoneUtility.js'

export const HEAT_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

/** The record's readings filed by weekday and Central hour, keeping the most on at once in each. */
export function heatOf(points) {
  const rows = HEAT_DAYS.map(() => Array(24).fill(0))
  let top = null
  for (const point of points || []) {
    const clock = clockIn(point.at)
    const day = HEAT_DAYS.findIndex(name => name.startsWith(clock?.weekday || '?'))
    if (day < 0) continue
    const value = Math.max(rows[day][clock.hour], point.peak ?? point.live ?? 0)
    rows[day][clock.hour] = value
    if (value > (top?.value ?? 0)) top = { day, hour: clock.hour, value }
  }
  return { rows, peak: top?.value ?? 0, top }
}

/** The busiest hour as a sentence. */
export function busiestLine(top) {
  if (!top) return null
  const hour = top.hour % 12 || 12
  const part = top.hour < 12 ? 'in the morning' : top.hour < 17 ? 'in the afternoon' : 'at night'
  const at = top.hour === 0 ? 'at midnight' : top.hour === 12 ? 'at noon' : `at ${hour} ${part}`
  return `${HEAT_DAYS[top.day]} ${at} was the busiest, with ${top.value} on at once.`
}
