// A dropped request must not read as "signed out", or signed-in visitors land
// on the sign-in form. Retries first; if every try fails, reports unreachable.

const sleep = ms => new Promise(settle => setTimeout(settle, ms))

// Two quick retries for a request that was simply dropped.
export const SESSION_RETRIES = 2
export const SESSION_RETRY_MS = 350

// Then one late retry: real outages last 2-3 s, longer than the quick retries.
export const SESSION_WAIT_MS = 5000

/**
 * Whether a retry could get a different answer: only for a request that never
 * completed. Safari reports a failed fetch only as "Load failed".
 *
 * @param {unknown} cause
 * @returns {boolean}
 */
export function worthAnotherAsk(cause) {
  if (!cause) return false
  const name = typeof cause === 'object' && cause !== null ? String(cause.name ?? '') : ''
  if (name === 'AuthRetryableFetchError') return true
  if (name === 'AuthSessionMissingError' || name === 'AuthApiError') return false
  const said = String(
    (typeof cause === 'object' && cause !== null && cause.message) || cause || ''
  ).toLowerCase()
  return /load failed|failed to fetch|networkerror|network request failed|err_network|err_internet_disconnected/.test(
    said
  )
}

/**
 * Runs one auth call with retries. Used for the session read and the refresh.
 *
 * @param {() => Promise<{data?: object, error?: unknown}>} request - the auth call.
 * @param {{pause?: (ms: number) => Promise<void>}} [options]
 * @returns {Promise<{answer: object|null, cause: unknown, unreachable: boolean,
 *   asked: number}>} `unreachable` is true only when every attempt failed at
 *   the network layer.
 */
export async function askWithLadder(request, { pause = sleep } = {}) {
  // 350 ms, 700 ms, then 5 s.
  const rungs = [
    ...Array.from({ length: SESSION_RETRIES }, (_, step) => SESSION_RETRY_MS * (step + 1)),
    SESSION_WAIT_MS,
  ]

  let asked = 0
  let last = null

  for (let attempt = 0; attempt <= rungs.length; attempt += 1) {
    asked += 1
    let answer = null
    let cause = null
    try {
      answer = await request()
      cause = answer?.error ?? null
    } catch (thrown) {
      // Depending on the auth-js version, failures throw or come back as `error`.
      cause = thrown
    }

    if (!cause) return { answer, cause: null, unreachable: false, asked }

    last = cause
    if (!worthAnotherAsk(cause)) return { answer: null, cause, unreachable: false, asked }

    if (attempt < rungs.length) await pause(rungs[attempt])
  }

  return { answer: null, cause: last, unreachable: true, asked }
}

/**
 * Reads the stored session, retrying network failures.
 *
 * @param {{ask: () => Promise<{data?: {session?: object|null}, error?: unknown}>,
 *   pause?: (ms: number) => Promise<void>}} options - `ask` is the session read.
 * @returns {Promise<{session: object|null, unreachable: boolean, asked: number}>}
 *   `unreachable` is true only when every attempt failed at the network layer,
 *   and it is the one case where `session: null` does not mean signed out.
 */
export async function readSession({ ask, pause = sleep } = {}) {
  const { answer, unreachable, asked } = await askWithLadder(ask, { pause })
  // Unknown, not signed out.
  if (unreachable) return { session: null, unreachable: true, asked }
  return { session: answer?.data?.session ?? null, unreachable: false, asked }
}
