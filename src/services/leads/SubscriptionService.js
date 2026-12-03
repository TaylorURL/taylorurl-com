import { faultMessage } from '../../utils/errors/FaultUtility.js'

const FUNCTIONS_URL = 'https://gujgtjqqurildqurpffh.supabase.co/functions/v1'
const PUBLISHABLE_KEY = 'sb_publishable_qn4ZWB2n95HGMJm0L58I0w_ClE_Qu4M'
const FROM_LINK = 'That link could not be used just now. Try it again.'
const FALLBACK_ERROR = 'That did not go through just now. Try it again.'

/**
 * Posts to a subscription edge function. Resolves to `{ already }` (true when
 * it was already done); on a non-2xx answer throws an Error with a readable sentence.
 */
async function post(slug, body, fallback = FALLBACK_ERROR) {
  const response = await fetch(`${FUNCTIONS_URL}/${slug}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: PUBLISHABLE_KEY,
    },
    body: JSON.stringify(body),
  })

  const payload = await response.json().catch(() => null)
  // Message from the body, not the status: status messages like "sign in again"
  // make no sense to a list subscriber, who has no account.
  if (!response.ok) throw new Error(faultMessage(payload, fallback))
  return { already: Boolean(payload?.already) }
}

/** Takes the address a link names off the list and onto suppression. */
export function unsubscribeToken(token) {
  return post('unsubscribe', { token }, FROM_LINK)
}

/** Unsubscribes a typed address. `already` is always false: the answer never says if it was listed. */
export function unsubscribeAddress(email) {
  return post(
    'unsubscribe',
    { email },
    'That address could not be taken off the list. Try it again.'
  )
}
