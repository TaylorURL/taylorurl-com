import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'

const ENDPOINT = '/api/proposal'

const NOT_READ = 'This proposal could not be opened just now. Try again, or call (936) 391-1956.'
const NOT_OPENED = 'Checkout could not be opened just now. Try again, or call (936) 391-1956.'

/**
 * Reads the proposal fresh on every visit, since its prices can be edited at any time.
 * @param {string} key The private key in the link.
 * @returns {Promise<object|null>} The sheet, or null where the key opens none.
 *   Rejects with a sentence for the reader.
 */
export async function readProposal(key) {
  let response
  try {
    response = await fetch(`${ENDPOINT}?p=${encodeURIComponent(key)}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
  } catch (cause) {
    throw new Error(faultMessage(cause, NOT_READ))
  }
  if (response.status === 404) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(faultFromResponse(response, payload, NOT_READ))
  return payload
}

/**
 * Opens a checkout and returns its address. Only add-on names are sent; prices are read on the server.
 * @param {string} key
 * @param {string[]} addons The names of the add-ons ticked.
 * @returns {Promise<string>} The checkout's address.
 */
export async function payProposal(key, addons) {
  let response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p: key, addons }),
    })
  } catch (cause) {
    throw new Error(faultMessage(cause, NOT_OPENED))
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.url) {
    throw new Error(faultFromResponse(response, payload, NOT_OPENED))
  }
  return payload.url
}
