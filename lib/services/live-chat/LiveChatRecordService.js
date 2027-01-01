// The chat's stored threads: counts turns for the ceilings and records each exchange.

import { randomUUID } from 'node:crypto'

import { countOf, stillHolding } from '../db/RowService.js'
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

// Stores the visitor's turn before the assistant is asked, so a turn that never gets an answer
// still leaves a row. A first turn has no thread yet, so it is held on a provisional one that
// record() moves to the assistant's thread. Returns { id, session, provisional } or null.
export async function hold(db, { session, caller, entryPath, message, read }) {
  const thread = session || randomUUID()
  try {
    const { data: existing } = await db
      .from('live_chat_sessions')
      .select('id')
      .eq('id', thread)
      .maybeSingle()

    if (!existing) {
      const { error } = await db.from('live_chat_sessions').insert({
        id: thread,
        caller_hash: caller,
        entry_path: entryPath,
        last_at: new Date().toISOString(),
      })
      if (error) throw error
    }

    const { data, error } = await db
      .from('live_chat_messages')
      .insert({
        session_id: thread,
        role: 'visitor',
        body: message,
        verdict: read.verdict,
        labels: read.labels,
        caller_hash: caller,
      })
      .select('id')
      .single()
    if (error) throw error

    return { id: data.id, session: thread, provisional: !session }
  } catch (cause) {
    console.error('live-chat: holding: %s', cause.message)
    return null
  }
}

const TALLY_TRIES = 5
const UNIQUE_VIOLATION = '23505'

// Adds one turn to the thread's totals. Two tabs can share a thread, so the write goes through only
// while `turns` is what was read, and is worked out again when it is not. `notified` is left to
// markNotified, which can write between the read and this.
async function tally(db, { session, caller, entryPath, left, read, cost }) {
  for (let attempt = 0; attempt < TALLY_TRIES; attempt += 1) {
    const { data: existing, error: readError } = await db
      .from('live_chat_sessions')
      .select('turns, cost_usd, flagged, flag_labels, lead_email, lead_phone, notified')
      .eq('id', session)
      .maybeSingle()
    if (readError) throw readError

    const email = left.email || existing?.lead_email || null
    const phone = left.phone || existing?.lead_phone || null
    const row = {
      caller_hash: caller,
      last_at: new Date().toISOString(),
      turns: (existing?.turns || 0) + 1,
      cost_usd: Number(existing?.cost_usd || 0) + Number(cost || 0),
      flagged: Boolean(existing?.flagged) || read.verdict !== 'clear',
      flag_labels: [...new Set([...(existing?.flag_labels || []), ...read.labels])],
      lead_email: email,
      lead_phone: phone,
    }

    const threads = db.from('live_chat_sessions')
    const { data: written, error } = existing
      ? await stillHolding(threads.update(row).eq('id', session), 'turns', existing.turns).select(
          'id'
        )
      : await threads
          .insert({ ...row, id: session, entry_path: entryPath, notified: false })
          .select('id')
    if (error && error.code !== UNIQUE_VIOLATION) throw error
    if (written?.length) return { existing, email, phone }
  }
  throw new Error('the thread kept changing')
}

/** Marks a thread's lead notice sent. Until then every later turn offers it again. */
export async function markNotified(db, session) {
  const { error } = await db.from('live_chat_sessions').update({ notified: true }).eq('id', session)
  if (error) console.error('live-chat: marking: %s', error.message)
}

// A turn with no session (a refusal before any upstream call) has nothing to attach to,
// so it is not recorded. A turn already held by hold() gets only its answer added.
// Returns null on failure.
export async function record(db, { session, caller, entryPath, message, reply, read, cost, held }) {
  if (!session) return null

  try {
    const left = contactIn(message)

    const { existing, email, phone } = await tally(db, {
      session,
      caller,
      entryPath,
      left,
      read,
      cost,
    })

    const visitor = {
      session_id: session,
      role: 'visitor',
      body: message,
      verdict: read.verdict,
      labels: read.labels,
      caller_hash: caller,
    }
    const answer = { session_id: session, role: 'assistant', body: reply, labels: [] }

    if (held) {
      const { error: moveError } = await db
        .from('live_chat_messages')
        .update({ session_id: session, labels: read.labels })
        .eq('id', held.id)
      if (moveError) throw moveError
      if (held.provisional && held.session !== session) {
        await db.from('live_chat_sessions').delete().eq('id', held.session)
      }
    }

    const { error: messagesError } = await db
      .from('live_chat_messages')
      .insert(held ? [answer] : [visitor, answer])
    if (messagesError) throw messagesError

    // Due from the turn the address first appears until a notice has gone.
    const due = (email || phone) && !existing?.notified
    if (!due) return { lead: null }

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
