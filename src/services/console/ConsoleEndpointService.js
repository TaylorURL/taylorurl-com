import { faultFromResponse } from '@utils/errors/FaultUtility'

// Each call returns the response and body together, since faultFromResponse needs both.
// A non-JSON body, such as a relay's error page, reads as {} so the status still decides.

/**
 * A signed-in GET that skips the browser cache.
 * @param {string} token
 * @param {string} url
 * @returns {Promise<{response: Response, payload: object}>}
 */
export async function readEndpoint(token, url) {
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
  })
  const payload = await response.json().catch(() => ({}))
  return { response, payload }
}

/**
 * A signed-in JSON POST. init can change the method or add keepalive for writes while the page closes.
 * @param {string} token
 * @param {string} url
 * @param {object} body
 * @param {RequestInit} [init]
 * @returns {Promise<{response: Response, payload: object}>}
 */
export async function writeEndpoint(token, url, body, init = {}) {
  const response = await fetch(url, {
    method: 'POST',
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => ({}))
  return { response, payload }
}

/**
 * PUTs a file to a signed bucket URL. Only the status is used: the bucket's XML error is no help to a reader.
 * @param {string} url
 * @param {File} file
 * @param {string} fallback
 * @returns {Promise<string|null>} null once the file is in
 */
export async function putSigned(url, file, fallback) {
  const put = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  return put.ok ? null : faultFromResponse(put, null, fallback)
}
