// Svix signs the raw bytes, so callers must turn body parsing off and read the stream.
// The header can carry several signatures while a secret is rotated; any match passes.

import { createHmac, timingSafeEqual } from 'node:crypto'

/** Constant-time string comparison. */
export function same(a, b) {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

/**
 * @param {object} headers The request headers, lowercased as Node hands them over.
 * @param {string} body The raw body.
 * @param {string} secret The `whsec_` signing secret of the webhook.
 * @returns {boolean}
 */
export function signedByResend(headers, body, secret) {
  if (!secret || !body) return false
  const id = headers['svix-id']
  const stamp = headers['svix-timestamp']
  const offered = headers['svix-signature']
  if (!id || !stamp || !offered) return false

  const key = Buffer.from(String(secret).replace(/^whsec_/, ''), 'base64')
  const expected = createHmac('sha256', key).update(`${id}.${stamp}.${body}`).digest('base64')
  return String(offered)
    .split(' ')
    .some(entry => {
      const [version, value] = entry.split(',')
      return version === 'v1' && value && same(value, expected)
    })
}
