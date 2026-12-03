// Uses AbortController, not timedFetch: callers detect a timeout by the AbortError it raises.

const SESSIONS = 'https://api.stripe.com/v1/checkout/sessions'

// Covers headers and body, since a stall on the body is also no answer.
const TIMEOUT_MS = 10000

/**
 * Form-encodes fields for Stripe (bracket keys, not JSON), skipping empty values.
 * @param {Record<string, unknown>} fields
 * @returns {URLSearchParams}
 */
export function form(fields) {
  const body = new URLSearchParams()
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === '') continue
    body.append(key, String(value))
  }
  return body
}

/** The buyer's email from whichever field Stripe filled in, or null. */
export function buyerEmail(session) {
  return session?.customer_details?.email || session?.customer_email || null
}

/** @returns {Promise<{answer: Response, session: any}>} Rejects with AbortError at the deadline. */
async function ask(url, init) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const answer = await fetch(url, { ...init, signal: controller.signal })
    return { answer, session: await answer.json() }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Opens a checkout session. Rejects with AbortError on timeout.
 * @param {URLSearchParams} fields Output of `form`.
 * @param {string} secret The account's secret key.
 */
export function openSession(fields, secret) {
  return ask(SESSIONS, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: fields,
  })
}

/**
 * Reads one checkout session.
 * @param {string} id Must already be validated: it goes into the URL path.
 * @param {string} secret The account's secret key.
 */
export function readSession(id, secret) {
  return ask(`${SESSIONS}/${id}`, { headers: { Authorization: `Bearer ${secret}` } })
}
