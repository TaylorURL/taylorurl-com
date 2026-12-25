import { UUID_PATTERN } from '../db/FieldUtility.js'

/** Stripe may send an expanded object or a bare id. */
export function idOf(object) {
  return typeof object === 'string' ? object : object?.id || null
}

/** Returned to Stripe and back, so the shape is checked before it reaches the database. */
export function briefId(session) {
  const held = session?.metadata?.brief_id
  return typeof held === 'string' && UUID_PATTERN.test(held.trim()) ? held.trim() : null
}

/**
 * A quoted figure the checkout wrote on the session. A subscription total
 * mixes build and first month, so it cannot be split afterward.
 *
 * @param {object} session
 * @param {string} key Which metadata figure: the build, or the monthly.
 * @returns {number|null} Cents, or null to fall back to the published floor.
 */
export function quoted(session, key) {
  const written = session?.metadata?.[key]
  if (written === undefined || written === null || written === '') return null
  const cents = Number(written)
  if (!Number.isInteger(cents) || cents < 0) return null
  return cents
}

export function stamped(session, key) {
  const value = session?.metadata?.[key]
  return typeof value === 'string' ? value.trim() : ''
}
