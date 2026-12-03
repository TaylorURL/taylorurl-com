// Products get an id made from their name so each service has one product; inline
// products would pile up a new duplicate on every checkout.

import { timedFetch } from '../http/TimedFetchService.js'

const PRODUCTS = 'https://api.stripe.com/v1/products'

const TIMEOUT_MS = 10000

/**
 * The product id for a line's name, e.g. "Ads & More" -> `proposal_ads_and_more`.
 * @param {string} name
 * @returns {string}
 */
export function productId(name) {
  const slug = String(name)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80)
  return `proposal_${slug || 'line'}`
}

async function ask(url, secret, body) {
  const answer = await timedFetch(
    url,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${secret}`,
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      ...(body ? { body } : {}),
    },
    TIMEOUT_MS
  )
  return { answer, payload: await answer.json().catch(() => ({})) }
}

/**
 * The id of the product a line is sold as, created or unarchived if needed.
 * "Already exists" counts as success: two checkouts can race to create it.
 * @param {string} name The line's name, as the sheet prints it.
 * @param {string} secret The account's secret key.
 * @returns {Promise<string>} Rejects with Stripe's own message.
 */
export async function ensureProduct(name, secret) {
  const id = productId(name)
  const found = await ask(`${PRODUCTS}/${id}`, secret)
  if (found.answer.ok) {
    if (found.payload.active === false || found.payload.name !== name) {
      const revived = await ask(
        `${PRODUCTS}/${id}`,
        secret,
        new URLSearchParams({ active: 'true', name })
      )
      if (!revived.answer.ok) {
        throw new Error(
          revived.payload?.error?.message || `Stripe answered ${revived.answer.status}.`
        )
      }
    }
    return id
  }
  if (found.answer.status !== 404) {
    throw new Error(found.payload?.error?.message || `Stripe answered ${found.answer.status}.`)
  }

  const made = await ask(PRODUCTS, secret, new URLSearchParams({ id, name }))
  if (made.answer.ok || made.payload?.error?.code === 'resource_already_exists') return id
  throw new Error(made.payload?.error?.message || `Stripe answered ${made.answer.status}.`)
}

/**
 * Every line's product id, keyed by the line's name.
 * @param {string[]} names
 * @param {string} secret
 * @returns {Promise<Map<string, string>>}
 */
export async function ensureProducts(names, secret) {
  const unique = [...new Set(names)]
  const ids = await Promise.all(unique.map(name => ensureProduct(name, secret)))
  return new Map(unique.map((name, at) => [name, ids[at]]))
}
