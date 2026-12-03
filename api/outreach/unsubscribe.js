/**
 * Unsubscribes a prospect by `unsub_token` on GET (link) or POST (RFC 8058 one-click), with no confirmation step.
 * Deliberately outside the OutreachRuntimeService auth: the reader has no secret or session, so the UUID token is the credential.
 */

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { answer, readToken } from '../../lib/utils/http/UnsubscribeUtility.js'
import { connect } from '../../lib/services/db/DBClientService.js'
import { UUID_PATTERN } from '../../lib/utils/db/FieldUtility.js'

/**
 * @returns {'done'|'already'|'invalid'|'failed'} What the token turned out to be.
 */
async function retire(db, token) {
  const { data: prospect, error: lookupError } = await db
    .from('outreach_prospects')
    .select('id, email, stage')
    .eq('unsub_token', token)
    .maybeSingle()

  if (lookupError) return 'failed'
  if (!prospect) return 'invalid'
  if (prospect.stage === 'unsubscribed') return 'already'

  const { error: updateError } = await db
    .from('outreach_prospects')
    .update({ stage: 'unsubscribed', skip_reason: 'unsubscribed by link' })
    .eq('id', prospect.id)
  if (updateError) return 'failed'

  // Suppression keeps the address off every other list; ignoreDuplicates keeps an earlier, more specific reason.
  if (prospect.email) {
    const address = String(prospect.email).toLowerCase()
    const { error: suppressionError } = await db
      .from('suppression')
      .upsert(
        { email: address, reason: 'unsubscribed', note: 'outreach link' },
        { onConflict: 'email', ignoreDuplicates: true }
      )
    if (suppressionError) return 'failed'

    // Suppression already stops sends; this keeps the list screen from showing the address as subscribed.
    const { error: listError } = await db
      .from('subscribers')
      .update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() })
      .eq('email', address)
      .neq('status', 'unsubscribed')
    if (listError) console.error('outreach unsubscribe: list: %s', listError.message)
  }

  return 'done'
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    response.status(405).json({ error: 'GET or POST only' })
    return
  }

  response.setHeader('Cache-Control', 'private, no-store')

  const token = readToken(request)
  if (!UUID_PATTERN.test(token)) {
    answer(request, response, { state: 'invalid', status: 400 })
    return
  }

  const connected = connect()
  if (!connected) {
    answer(request, response, { state: 'failed', status: 503 })
    return
  }

  let state = 'failed'
  try {
    state = await retire(connected.db, token)
  } catch (cause) {
    console.error('outreach unsubscribe: %s', cause.message)
  }

  answer(request, response, { state, status: state === 'invalid' ? 404 : 500 })
}
