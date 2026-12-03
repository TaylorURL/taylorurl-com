import { createHash, timingSafeEqual } from 'node:crypto'

const CRON_SECRET = process.env.CRON_SECRET || ''

const digest = value => createHash('sha256').update(String(value)).digest()

/**
 * Whether the call carries Vercel's `CRON_SECRET`; always false when the secret is unset.
 * Compares digests so timing leaks neither the secret nor its length.
 * @param {string} authorization A `Bearer` header, or the bare token.
 * @returns {boolean}
 */
export function isScheduler(authorization) {
  if (!CRON_SECRET) return false
  const token = String(authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return false
  return timingSafeEqual(digest(token), digest(CRON_SECRET))
}
