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
