/**
 * The two questions every authenticated endpoint asks before it does anything.
 *
 * They are here rather than beside each handler because the answers are the
 * shape of the API rather than the business of any one endpoint: a caller
 * meeting a different refusal at one door than at the next has to learn each
 * door separately, and a door that forgets to ask is not visibly different from
 * one that asked and was satisfied.
 *
 * Each writes its own refusal and reports whether the request may go on, so a
 * handler reads as a list of gates rather than as nested conditions.
 */

/**
 * The caller's `Authorization` header, or null once the refusal is written.
 *
 * The header is only checked for its scheme here. Whether the token behind it
 * means anything is a question for whoever can verify it.
 *
 * @param {object} request
 * @param {object} response
 * @returns {string|null}
 */
export function bearerOr401(request, response) {
  const authorization = request.headers.authorization || ''
  if (authorization.startsWith('Bearer ')) return authorization
  response.status(401).json({ error: 'not authorized' })
  return null
}

/**
 * Whether the request's method is one of `allowed`, refusing it if not.
 *
 * A 405 carries `Allow`, which is what tells a caller which method to use
 * instead rather than leaving it to guess.
 *
 * @param {object} request
 * @param {object} response
 * @param {string[]} allowed Methods, in the order the header should list them.
 * @returns {boolean}
 */
export function methodsOr405(request, response, allowed) {
  if (allowed.includes(request.method)) return true
  response.setHeader('Allow', allowed.join(', '))
  response.status(405).json({ error: `${allowed.join(' or ')} only` })
  return false
}
