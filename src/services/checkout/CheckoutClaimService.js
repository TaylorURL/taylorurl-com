const ENDPOINT = '/api/checkout-claim'

/**
 * The buyer from a finished checkout, plus a sign-in token while the one-use key is valid. Returns
 * null on any failure instead of throwing, so a buyer who just paid never sees an error.
 * @param {string|null|undefined} sessionId Stripe's id, from the return address.
 * @param {string|null|undefined} claim The one-use key, from the same address.
 * @returns {Promise<ClaimedBuyer|null>}
 * @typedef {object} ClaimedBuyer
 * @property {string|null} email
 * @property {string|null} name
 * @property {string|null} business
 * @property {string|null} token
 * @property {string|null} type
 */
export async function claimCheckout(sessionId, claim) {
  if (!sessionId) return null
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session: sessionId, claim: claim || '' }),
    })
    if (!response.ok) return null
    const payload = await response.json().catch(() => null)
    if (!payload) return null
    const held = value => (typeof value === 'string' && value ? value : null)
    return {
      email: held(payload.email),
      name: held(payload.name),
      business: held(payload.business),
      token: held(payload.token),
      type: held(payload.type),
    }
  } catch {
    return null
  }
}
