import { dayIn } from '../../../lib/utils/time/ZoneUtility.js'

/** Cents as dollars, or a dash when the amount is not known. */
export function money(cents, { cents: showCents = true } = {}) {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return '—'
  const places = showCents && cents % 100 ? 2 : 0
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  })}`
}

// Stripe stamps the instant money moved; its month is the one it was in Texas.
const monthIn = seconds => dayIn(new Date(seconds * 1000)).slice(0, 7)

/** What came in each month, oldest first, as `{key, name, value, count}`. */
export function paidByMonth(payments) {
  const months = new Map()
  for (const one of payments || []) {
    if (one.status !== 'paid' || !one.at) continue
    const key = monthIn(one.at)
    const held = months.get(key) || { value: 0, count: 0 }
    months.set(key, { value: held.value + (one.cents || 0), count: held.count + 1 })
  }
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, held]) => ({
      key,
      ...held,
      // The key is a calendar month, not an instant, so it is read and written in UTC.
      name: new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'long',
      }),
    }))
}

/** This calendar month's entry, a zero one where nothing has been paid yet. */
export function thisMonth(months, now = Date.now()) {
  const key = monthIn(now / 1000)
  return months.find(month => month.key === key) ?? { key, value: 0, count: 0 }
}
