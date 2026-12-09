/**
 * The zone every time in this project is read in. Every business under TaylorURL's roof keeps Central
 * hours. The zone is named, not an offset, because the offset shifts twice a year. Left to itself `Intl`
 * answers in the zone the code runs in: the visitor's laptop in the browser, UTC inside a function.
 */

export const ZONE = 'America/Chicago'

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * A value that may be an instant, coerced to one. A bare `YYYY-MM-DD` is refused rather than parsed:
 * the platform reads it as UTC midnight, which is the previous evening in Central.
 *
 * @param {Date|string|number} value
 * @returns {Date|null} null when the value is absent or unreadable
 */
function instant(value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'string' && DATE_ONLY.test(value)) return null
  const at = value instanceof Date ? value : new Date(value)
  return Number.isNaN(at.getTime()) ? null : at
}

/**
 * An instant, written the way it was lived in Central.
 *
 * @param {Date|string|number} value
 * @param {Intl.DateTimeFormatOptions} [options]
 * @param {string} [fallback] what to render when there is no readable instant
 * @returns {string}
 */
export function formatInstant(value, options = {}, fallback = '—') {
  const at = instant(value)
  if (!at) return fallback
  return at.toLocaleString('en-US', { timeZone: ZONE, ...options })
}

/**
 * The calendar date an instant fell on in Central, as `YYYY-MM-DD`: the key a day bucket is built on.
 *
 * @param {Date|string|number} [value]
 * @returns {string}
 */
export function dayIn(value = new Date()) {
  const at = instant(value)
  if (!at) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at)
}

/**
 * The clock an instant showed in Central, broken into numbers so a window can be compared as arithmetic.
 *
 * @param {Date|string|number} [value]
 * @returns {{date: string, weekday: string, hour: number, minute: number, minutes: number}|null}
 */
export function clockIn(value = new Date()) {
  const at = instant(value)
  if (!at) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(at)
  const part = type => parts.find(entry => entry.type === type)?.value ?? '0'
  const hour = Number(part('hour')) % 24
  const minute = Number(part('minute'))
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    weekday: parts.find(entry => entry.type === 'weekday')?.value ?? '',
    hour,
    minute,
    minutes: hour * 60 + minute,
  }
}

/** How far ahead of UTC the zone was at an instant, in milliseconds, read from the zone database. */
function offsetAt(at) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(at)
  const part = type => Number(parts.find(entry => entry.type === type)?.value ?? 0)
  const reading = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour') % 24,
    part('minute'),
    part('second')
  )
  return reading - at.getTime()
}

/**
 * The instant a wall-clock reading in Central happens at. Solved twice so the second pass lands on the
 * right side of a daylight saving boundary the first guess may have crossed.
 *
 * @param {string} date A `YYYY-MM-DD` calendar date in the zone.
 * @param {string} [time] A `HH:MM:SS` reading on that day.
 * @returns {Date}
 */
export function instantOf(date, time = '00:00:00') {
  const wall = new Date(`${date}T${time}Z`).getTime()
  const first = new Date(wall - offsetAt(new Date(wall)))
  return new Date(wall - offsetAt(first))
}
