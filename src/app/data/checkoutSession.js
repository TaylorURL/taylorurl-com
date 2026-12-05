const ENDPOINT = '/api/checkout-session'

/**
 * The address a finished checkout was paid with, or null.
 *
 * Every failure answers null rather than throwing. The only caller fills a
 * field in with this, and a field that stays empty is a field somebody types
 * into - which is exactly what they would have done anyway. A buyer who has
 * just paid should never meet an error about a lookup they did not ask for.
 *
 * @param {string|null|undefined} sessionId Stripe's id, as it comes back in
 *   the success address.
 * @returns {Promise<string|null>}
 */
export async function paidEmail(sessionId) {
  if (!sessionId) return null
  try {
    const response = await fetch(`${ENDPOINT}?session=${encodeURIComponent(sessionId)}`, {
      cache: 'no-store',
    })
    if (!response.ok) return null
    const payload = await response.json().catch(() => null)
    return typeof payload?.email === 'string' && payload.email ? payload.email : null
  } catch {
    return null
  }
}
