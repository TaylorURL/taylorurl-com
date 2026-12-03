// Read-only on purpose: the console section it serves shows money and must not change it.

import { timedFetch } from '../http/TimedFetchService.js'

const STRIPE_API = 'https://api.stripe.com/v1'

const TIMEOUT_MS = 10_000

// Stripe's largest page size.
const PAGE_SIZE = 100

// Loop guard only; hitting it is reported as complete: false, never hidden.
const MAX_PAGES = 20

/**
 * One Stripe collection, read page by page to the end.
 * @param {string} path The collection, as `customers` or `invoices`.
 * @param {string} secret The account's secret key.
 * @param {Record<string, string>} [query] Filters, less the paging.
 * @returns {Promise<{rows: object[], complete: boolean}>} Throws with Stripe's message on failure.
 */
export async function stripeList(path, secret, query = {}) {
  const rows = []
  let after = null

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const search = new URLSearchParams({ ...query, limit: String(PAGE_SIZE) })
    if (after) search.set('starting_after', after)

    const answer = await timedFetch(
      `${STRIPE_API}/${path}?${search}`,
      { headers: { Authorization: `Bearer ${secret}` } },
      TIMEOUT_MS
    )
    const payload = await answer.json().catch(() => ({}))

    if (!answer.ok) {
      // Stripe's message names the refused field: fine for logs, keep it out of browsers.
      throw new Error(payload?.error?.message || `Stripe answered ${answer.status} for ${path}.`)
    }

    const batch = Array.isArray(payload.data) ? payload.data : []
    rows.push(...batch)
    if (!payload.has_more || !batch.length) return { rows, complete: true }
    after = batch[batch.length - 1].id
  }

  return { rows, complete: false }
}
