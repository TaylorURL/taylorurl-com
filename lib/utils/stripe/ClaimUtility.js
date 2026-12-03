/**
 * One-use sign-in key for a buyer returning from Stripe. The checkout session id
 * is not secret (it shows in URLs and history), so it must never sign anyone in.
 * Only the key's hash goes to Stripe; the key is spent on first use and expires.
 */

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const CLAIM_PARAM = 'claim'

/** A day covers a tab reopened that evening; after that the buyer uses password reset. */
const CLAIM_WINDOW_MS = 24 * 60 * 60 * 1000

/** A key, and the hash of it that goes to Stripe. */
export function mintClaim() {
  const token = randomBytes(32).toString('base64url')
  return { token, hash: hashClaim(token) }
}

function hashClaim(token) {
  return createHash('sha256')
    .update(String(token || ''))
    .digest('hex')
}

/**
 * Whether an offered token matches the stored hash. Compared in constant time
 * so timing reveals nothing.
 *
 * @param {string} held The hash written on the Stripe session.
 * @param {string} offered The token presented by the browser.
 */
export function claimHolds(held, offered) {
  if (typeof held !== 'string' || held.length !== 64) return false
  if (typeof offered !== 'string' || !offered) return false
  const wanted = Buffer.from(held, 'utf8')
  const got = Buffer.from(hashClaim(offered), 'utf8')
  return got.length === wanted.length && timingSafeEqual(got, wanted)
}

/** Whether a checkout is still inside the window its key is good for. */
export function withinClaimWindow(createdSeconds, now = Date.now()) {
  const opened = Number(createdSeconds)
  if (!Number.isFinite(opened)) return false
  return now - opened * 1000 <= CLAIM_WINDOW_MS
}

/** The return URL for a paid checkout. Stripe fills in {CHECKOUT_SESSION_ID}. */
export function claimReturnUrl(siteUrl, token) {
  return `${siteUrl}/welcome?session_id={CHECKOUT_SESSION_ID}&${CLAIM_PARAM}=${token}`
}
