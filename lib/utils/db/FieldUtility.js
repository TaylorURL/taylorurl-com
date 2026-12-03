// Shared so every endpoint accepts and refuses the same values.

/** Postgres uuid shape, for testing a value only. Use `uuid` to get the value back. */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The value trimmed if it is a uuid, else null. Trims first, since ids copied from the console carry spaces.
 *
 * @param {unknown} value
 * @returns {string|null}
 */
export function uuid(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return UUID_PATTERN.test(trimmed) ? trimmed : null
}

/**
 * The value trimmed and cut to `max`, or null if empty. Long pastes are cut, not refused.
 *
 * @param {unknown} value
 * @param {number} max Characters the column holds.
 * @returns {string|null}
 */
export function field(value, max) {
  const trimmed = typeof value === 'string' ? value.trim().slice(0, max) : ''
  return trimmed || null
}
