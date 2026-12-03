const LANDING = '/unsubscribe'

/**
 * The token, query string first: one-click posts `List-Unsubscribe=One-Click` and keeps the token on the URL.
 * @param {object} request
 * @returns {string} The token trimmed, or an empty string.
 */
export function readToken(request) {
  const fromQuery = request.query?.token
  if (typeof fromQuery === 'string' && fromQuery.trim()) return fromQuery.trim()
  const fromBody = request.body?.token
  return typeof fromBody === 'string' ? fromBody.trim() : ''
}

/**
 * Answers a POST (mailbox one-click) with JSON and a GET with a redirect to the landing page.
 * @param {object} request
 * @param {object} response
 * @param {{state: 'done'|'already'|'invalid'|'failed', status?: number}} outcome status is used for a failed POST.
 */
export function answer(request, response, { state, status = 200 }) {
  if (request.method === 'POST') {
    const ok = state === 'done' || state === 'already'
    response.status(ok ? 200 : status).json({ ok, already: state === 'already', state })
    return
  }
  response.redirect(302, `${LANDING}?state=${state}`)
}
