// Every outgoing request carries a deadline so a stalled upstream cannot hold a billed function open until it is killed.
const DEFAULT_TIMEOUT_MS = 10_000

/**
 * `fetch` with a deadline; `init.signal` is replaced.
 *
 * @param {string|URL|Request} input What to ask for.
 * @param {RequestInit} [init] The request, less its signal, which this owns.
 * @param {number} [timeoutMs] The deadline.
 * @returns {Promise<Response>} Rejects with a `TimeoutError` at the deadline.
 */
export function timedFetch(input, init = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) })
}
