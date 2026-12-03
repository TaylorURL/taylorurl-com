import { SITE } from '../../constants/site/CurrentSiteConstants.js'

// Refusals are plain sentences because the console shows `error` to the person who pressed
// the button; scripts read the status code and `Allow` header instead.

/**
 * The `Authorization` header if it uses the Bearer scheme; otherwise writes a 401 and returns null.
 * Checks the scheme only, not the token.
 * @param {object} request
 * @param {object} response
 * @returns {string|null}
 */
export function bearerOr401(request, response) {
  const authorization = request.headers.authorization || ''
  if (authorization.startsWith('Bearer ')) return authorization
  // A missing token and a bad one get the same message: signing in again fixes both.
  response.status(401).json({ error: 'You are not signed in. Sign in and try that again.' })
  return null
}

/**
 * True if the method is in `allowed`; otherwise writes a 405 with an `Allow` header.
 * @param {object} request
 * @param {object} response
 * @param {string[]} allowed Methods, in the order the header should list them.
 * @returns {boolean}
 */
export function methodsOr405(request, response, allowed) {
  if (allowed.includes(request.method)) return true
  response.setHeader('Allow', allowed.join(', '))
  response
    .status(405)
    .json({ error: 'That request could not be handled here. Reload the page and try again.' })
  return false
}

/**
 * True if this site serves the endpoint; otherwise writes a 404. Every Vercel project deploys
 * all of `api/`, so without this the subsidiary would run every endpoint on the studio's credentials.
 * 404, not 403, so a scanner learns nothing about the other site.
 * @param {object} request
 * @param {object} response
 * @returns {boolean} Whether the request may go on.
 */
export function servedHereOr404(request, response) {
  const allowed = SITE.apiAllowlist
  // null means every endpoint is served; an empty array means none.
  if (allowed === null) return true

  const path = (request.url || '').split('?')[0]
  // Trailing slashes should never arrive, but are stripped so the gate cannot fail open on one.
  const endpoint = path
    .replace(/^\/+/, '')
    .replace(/^api\//, '')
    .replace(/\.js$/, '')
    .replace(/\/+$/, '')

  if (allowed.includes(endpoint)) return true
  response.status(404).json({ error: 'That is not available on this site.' })
  return false
}
