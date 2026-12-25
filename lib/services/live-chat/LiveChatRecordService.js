// The chat's stored threads: counts turns for the ceilings and records each exchange.

import { countOf } from '../db/RowService.js'
import { contactIn } from '../../utils/live-chat/LiveChatScreenUtility.js'

export function countSince(db, since, caller) {
  let query = db
    .from('live_chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'visitor')
    .gte('created_at', new Date(since).toISOString())
  if (caller) query = query.eq('caller_hash', caller)
  return countOf(query)
}

export async function turnsOn(db, session) {
  const { data } = await db
    .from('live_chat_sessions')
    .select('turns')
    .eq('id', session)
    .maybeSingle()
  return data?.turns || 0
}

// A turn with no session (a refusal before any upstream call) has nothing to attach to,
// so it is not recorded. Returns null on failure.
export async function record(db, { session, caller, entryPath, message, reply, read, cost }) {
  if (!session) return null

  try {
    const left = contactIn(message)

    const { data: existing } = await db
      .from('live_chat_sessions')
      .select('turns, cost_usd, flagged, flag_labels, lead_email, lead_phone, notified')
      .eq('id', session)
      .maybeSingle()

    const email = left.email || existing?.lead_email || null
    const phone = left.phone || existing?.lead_phone || null
    const labels = [...new Set([...(existing?.flag_labels || []), ...read.labels])]

    const { error } = await db.from('live_chat_sessions').upsert(
      {
        id: session,
        caller_hash: caller,
        entry_path: existing ? undefined : entryPath,
        last_at: new Date().toISOString(),
        turns: (existing?.turns || 0) + 1,
        cost_usd: Number(existing?.cost_usd || 0) + Number(cost || 0),
        flagged: Boolean(existing?.flagged) || read.verdict !== 'clear',
        flag_labels: labels,
        lead_email: email,
        lead_phone: phone,
        notified: Boolean(existing?.notified) || Boolean(email || phone),
      },
      { onConflict: 'id' }
    )
    if (error) throw error

    const { error: messagesError } = await db.from('live_chat_messages').insert([
      {
        session_id: session,
        role: 'visitor',
        body: message,
        verdict: read.verdict,
        labels: read.labels,
        caller_hash: caller,
      },
      { session_id: session, role: 'assistant', body: reply, labels: [] },
    ])
    if (messagesError) throw messagesError

    // The notice goes out once, on the turn the address first appears.
    const fresh = (left.email || left.phone) && !existing?.notified
    if (!fresh) return { lead: null }

    const transcript = await threadOf(db, session)
    return {
      lead: { email, phone, entryPath: entryPath || existing?.entry_path, transcript, session },
    }
  } catch (cause) {
    console.error('live-chat: recording: %s', cause.message)
    return null
  }
}

async function threadOf(db, session) {
  const { data } = await db
    .from('live_chat_messages')
    .select('role, body')
    .eq('session_id', session)
    .order('created_at', { ascending: true })
    .limit(60)

  return (data || [])
    .map(row => `${row.role === 'visitor' ? 'Visitor' : 'Assistant'}: ${row.body}`)
    .join('\n\n')
}
