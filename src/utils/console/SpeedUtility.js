// Lighthouse's own bands, so they match a PageSpeed report.
export function band(value) {
  if (value === null || value === undefined) return 'plain'
  if (value >= 90) return 'good'
  if (value >= 50) return 'warn'
  return 'bad'
}

export function measured(value, unit) {
  if (value === null || value === undefined) return '—'
  if (unit === 'seconds') return `${(value / 1000).toFixed(1)}s`
  if (unit === 'ms') return `${Math.round(value)}ms`
  return Number(value).toFixed(3)
}

export function since(stamp) {
  if (!stamp) return 'not measured yet'
  const minutes = Math.round((Date.now() - new Date(stamp).getTime()) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.round(hours / 24)} days ago`
}
