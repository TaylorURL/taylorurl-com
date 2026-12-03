// Counts live in instance memory, one record per instance; a ceiling that must
// hold across instances is counted in the database, with this as the cheap first refusal.
import { createHash } from 'node:crypto'

/** The caller's address, as the platform's proxy reports it. */
export function callerAddress(request) {
  const forwarded = request.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length) return forwarded.split(',')[0].trim()
  return request.socket?.remoteAddress || 'unknown'
}

/**
 * A peppered digest of the address; null without a pepper, since a bare IPv4 digest reverses by lookup table.
 * @param {string} address The caller's address.
 * @param {string} [pepper] The secret the digest is peppered with.
 * @returns {string|null}
 */
export function callerHash(address, pepper) {
  if (!pepper) return null
  return createHash('sha256').update(`${pepper}:${address}`).digest('hex').slice(0, 32)
}

/**
 * A per-window counter of callers; each window keeps its own record, so endpoints never share an allowance.
 * @param {{ limit: number, windowMs: number }} spec What the window allows.
 * @returns {{ windowMs: number, allows: (address: string, now?: number) => boolean }}
 */
export function callerWindow({ limit, windowMs }) {
  const seen = new Map()

  return {
    windowMs,
    allows(address, now = Date.now()) {
      for (const [key, times] of seen) {
        const live = times.filter(time => now - time < windowMs)
        if (live.length) seen.set(key, live)
        else seen.delete(key)
      }

      const recent = seen.get(address) || []
      if (recent.length >= limit) return false
      seen.set(address, [...recent, now])
      return true
    },
  }
}
