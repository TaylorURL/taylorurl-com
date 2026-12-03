/**
 * Unsubscribe link for new-business emails. The token is the only credential. Adds the address
 * to the shared suppression list and marks the lead and its call-list row unsubscribed.
 */

import { connect } from '../../lib/services/db/DBClientService.js'
import { UUID_PATTERN } from '../../lib/utils/db/FieldUtility.js'
import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { answer, readToken } from '../../lib/utils/http/UnsubscribeUtility.js'

async function retire(db, token) {
  const { data: lead, error } = await db
    .from('new_business_leads')
    .select('id, email, stage, prospect_id')
    .eq('unsub_token', token)
    .maybeSingle()
  if (error) return 'failed'
  if (!lead) return 'invalid'
  if (lead.stage === 'unsubscribed') return 'already'

  if (lead.email) {
    const { error: held } = await db.from('suppression').upsert(
      {
        email: String(lead.email).toLowerCase(),
        reason: 'unsubscribed',
        note: 'new business mail',
      },
      { onConflict: 'email', ignoreDuplicates: true }
    )
    if (held) return 'failed'
  }

  const at = new Date().toISOString()
  const { error: marked } = await db
    .from('new_business_leads')
    .update({ stage: 'unsubscribed', updated_at: at })
    .eq('id', lead.id)
  if (marked) return 'failed'

  if (lead.prospect_id) {
    const { error: mirrored } = await db
      .from('outreach_prospects')
      .update({ stage: 'unsubscribed' })
      .eq('id', lead.prospect_id)
    if (mirrored) return 'failed'
  }
  return 'done'
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    return response.status(405).json({ error: 'GET or POST only' })
  }
  response.setHeader('Cache-Control', 'private, no-store')

  const token = readToken(request)
  if (!UUID_PATTERN.test(token)) return answer(request, response, { state: 'invalid', status: 400 })

  const wired = connect()
  if (!wired) return answer(request, response, { state: 'failed', status: 503 })

  const state = await retire(wired.db, token)
  answer(request, response, { state, status: state === 'invalid' ? 400 : 500 })
}
