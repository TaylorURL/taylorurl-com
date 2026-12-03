// The far end verifies the session; refusal and 5xx text is logged, never shown, because it was written for operators.
// Keyed on status: this side cannot know why the far end refused, so the sentence names only what the status means.
const REFUSALS = new Map([
  [400, 'That was not accepted as sent. Check what you entered and try again.'],
  [401, 'You are not signed in any more. Sign in and try that again.'],
  [403, 'This account is not allowed to do that.'],
  [404, 'That is not there any more.'],
  [409, 'That has already been done.'],
  [413, 'That is too large to send. Try a smaller one.'],
  [422, 'That was not accepted as sent. Check what you entered and try again.'],
  [429, 'That is being asked for too quickly. Wait a minute and try again.'],
])

/** A refusal on a status nothing above is written for. */
const REFUSED = 'That did not go through. Nothing was lost, so try it again.'

/** The far end answered, but with nothing this side can hand on. */
const TROUBLE =
  'The server had trouble with that. It is not something you did, so try again shortly.'

/** The far end did not answer at all: it ran out of time, or was never reached. */
const SILENT = 'That did not go through. Give it a moment and try again.'

/**
 * Proxies a console request to a Supabase function: 5xx becomes 502, no answer becomes 504.
 * @param {{upstream: string, timeoutMs: number, name: string, searchParams?: Record<string, string>}} route
 *   `name` appears only in the log, as a noun phrase.
 */
export async function proxyToEdge(request, response, { upstream, timeoutMs, name, searchParams }) {
  const url = new URL(upstream)
  for (const [key, value] of Object.entries(searchParams || {})) {
    if (value) url.searchParams.set(key, value)
  }

  const authorization = request.headers.authorization || ''
  const post = request.method === 'POST'

  try {
    const answer = await fetch(url, {
      method: request.method,
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: 'application/json',
        Authorization: authorization,
        ...(post ? { 'Content-Type': 'application/json' } : {}),
      },
      body: post ? JSON.stringify(request.body ?? {}) : undefined,
    })

    if (answer.status >= 500) {
      console.error('proxy: %s answered %d', name, answer.status)
      response.status(502).json({ error: TROUBLE })
      return
    }

    // A shared cache could serve an authorised answer to someone else.
    response.setHeader('Cache-Control', 'private, no-store')

    const body = await answer.json().catch(() => null)

    if (answer.status >= 400) {
      // Whole body: the detail may sit in `error`, `message` or `details`.
      console.error('proxy: %s refused with %d: %j', name, answer.status, body)
      response.status(answer.status).json({ error: REFUSALS.get(answer.status) || REFUSED })
      return
    }

    // An unparseable body would render as an empty table, so it is treated as a failure.
    if (!body) {
      console.error('proxy: %s answered %d with a body that would not parse', name, answer.status)
      response.status(502).json({ error: TROUBLE })
      return
    }

    response.status(answer.status).json(body)
  } catch (cause) {
    console.error('proxy: %s did not answer: %s', name, cause?.message || cause)
    response.status(504).json({ error: SILENT })
  }
}
