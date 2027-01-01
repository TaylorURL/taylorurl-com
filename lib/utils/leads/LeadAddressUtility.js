const EMAIL_LIMIT = 254

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * A plausible address, lowercased so one person never reads as two in mail; otherwise null.
 *
 * @param {unknown} value
 * @returns {string|null}
 */
export function usableEmail(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().toLowerCase()
  if (trimmed.length < 5 || trimmed.length > EMAIL_LIMIT) return null
  return EMAIL_PATTERN.test(trimmed) ? trimmed : null
}
