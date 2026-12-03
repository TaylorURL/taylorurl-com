// Lead unsubscribe link: unsub_token is the only credential. Adds a suppression row, which stops the
// newsletter and outreach too. Behaves like api/outreach/unsubscribe.js so both links act the same.

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { answer, readToken } from '../lib/utils/http/UnsubscribeUtility.js'
import { connect } from '../lib/services/db/DBClientService.js'
import { UUID_PATTERN } from '../lib/utils/db/FieldUtility.js'
import { LEADS } from '../lib/services/leads/LeadRecordService.js'

/**
 * Suppression row first: if only one write lands, it must be the one that stops mail.
 * @returns {'done'|'already'|'invalid'|'failed'}
 */
async function retire(db, token) {
  const { data: lead, error: lookupError } = await db
    .from(LEADS)
    .select('id, email, unsubscribed_at')
    .eq('unsub_token', token)
    .maybeSingle()

  if (lookupError) return 'failed'
  if (!lead) return 'invalid'
  if (lead.unsubscribed_at) return 'already'

  // An address already suppressed keeps its reason; a bounce or complaint is more specific.
  const { error: suppressError } = await db
    .from('suppression')
    .upsert(
      { email: lead.email, reason: 'unsubscribed', note: 'lead mail' },
      { onConflict: 'email', ignoreDuplicates: true }
    )
  if (suppressError) return 'failed'

  const { error: markError } = await db
    .from(LEADS)
    .update({ unsubscribed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', lead.id)
  if (markError) return 'failed'

  return 'done'
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    return response.status(405).json({ error: 'GET or POST only' })
  }

  const token = readToken(request)
  if (!UUID_PATTERN.test(token)) return answer(request, response, { state: 'invalid', status: 400 })

  const wired = connect()
  if (!wired) return answer(request, response, { state: 'failed', status: 503 })

  const state = await retire(wired.db, token)
  answer(request, response, { state, status: state === 'invalid' ? 400 : 500 })
}
