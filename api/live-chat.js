/**
 * Chat widget endpoint. GET says whether the assistant (hosted on the Pi) is reachable; POST
 * rate-limits, screens and forwards one visitor turn, records it, and mails the owner leads.
 */

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { reach } from '../lib/services/http/ReachService.js'
import { createClient } from '@supabase/supabase-js'
import { callerAddress, callerHash, callerWindow } from '../lib/utils/http/RateUtility.js'
import { countOf } from '../lib/services/db/RowService.js'
import { notice, sendNotice } from '../lib/services/mail/NoticeService.js'
import { overCeiling, retryAfter } from '../lib/utils/live-chat/LiveChatLimitUtility.js'
import { contactIn, leaked, REFUSAL, screen } from '../lib/utils/live-chat/LiveChatScreenUtility.js'

export const config = { maxDuration: 60 }

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

const AGENT_URL = process.env.LIVE_AGENT_URL || ''
const AGENT_SECRET = process.env.LIVE_AGENT_SECRET || ''

// Without all three there is no assistant behind this endpoint.
const WIRED = Boolean(SERVICE_KEY && AGENT_URL && AGENT_SECRET)

// Branch builds are never given the assistant, so a missing one there is not a fault.
const LIVE_SITE = (process.env.VERCEL_ENV || 'production') === 'production'

// Just over the upstream's own 45 s limit, so the upstream reports its own slow turns.
const AGENT_TIMEOUT_MS = 50000

// The probe crosses DNS-over-HTTPS and a remote TLS handshake first; 3 s timed out on healthy
// knocks and hid the widget. A healthy knock answers in about 400 ms.
const REACH_TIMEOUT_MS = 9000

// One lost request on the Pi's home connection is normal, not an outage.
const REACH_ASKS = 2

// Route drops last seconds; a shorter gap landed both tries in the same drop.
const REACH_RETRY_MS = 1500

// Seconds a yes is cached: one probe per minute instead of one per page.
const REACH_FRESH_S = 60

// Seconds a no is cached. Kept short and never served stale, because a no hides the widget for
// every visitor who gets it.
const REACH_DOWN_S = 10

const MAX_MESSAGE_CHARS = 2000
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// Per-instance limit that costs no query, so a script hammering one connection never hits the DB.
const BURST = callerWindow({ limit: 12, windowMs: 5 * 60 * 1000 })

// Mails once per hour per outage, not once per turn.
const OUTAGE_QUIET_MS = 60 * 60 * 1000
let outageToldAt = 0

// Stands in for the table's `notified` flag when the turn could not be recorded.
const MAILED = new Set()

const OFFLINE =
  'The assistant is not answering right now, which is on this end and not on yours. ' +
  'Trenton reads everything that reaches trenton@taylorurl.com and answers (936) 391-1956. ' +
  'Leave an address here and it reaches Trenton either way.'

function connect() {
  if (!SERVICE_KEY) return null
  return createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function countSince(db, since, caller) {
  let query = db
    .from('live_chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'visitor')
    .gte('created_at', new Date(since).toISOString())
  if (caller) query = query.eq('caller_hash', caller)
  return countOf(query)
}

/** @returns {Promise<{reply: string, session: string, cost: number}>} */
async function ask({ message, session }) {
  if (!AGENT_URL) throw new Error('no agent url')
  if (!AGENT_SECRET) throw new Error('no agent secret')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), AGENT_TIMEOUT_MS)
  try {
    const upstream = await reach(`${AGENT_URL}/reply`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${AGENT_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message, session: session || null }),
    })

    if (!upstream.ok) {
      const said = await upstream.text().catch(() => '')
      const detail = said.replaceAll(AGENT_SECRET, '[redacted]').slice(0, 200)
      throw new Error(`agent returned ${upstream.status} ${detail}`.trim())
    }

    const payload = await upstream.json()
    if (!payload.reply || !payload.session) throw new Error('agent returned no reply')
    return payload
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Whether a probe status means the assistant would take a turn. 401/403 mean a bad secret,
 * which is down even though the host answered.
 * @param {number} status
 * @returns {boolean}
 */
export function answering(status) {
  if (status === 401 || status === 403) return false
  return status < 500
}

/**
 * Whether a status came from the tunnel's gateway rather than the assistant: a 5xx is the
 * same brief route drop as a socket error, so it gets retried too.
 * @param {number} status
 * @returns {boolean}
 */
export function fromTheRoute(status) {
  return status >= 500
}

// Turns a gateway status into a throw so the retry loop handles it like a failed connection.
function routeFault(status) {
  const fault = new Error('the route to the assistant could not reach it')
  fault.code = `HTTP ${status}`
  return fault
}

/**
 * Returns a log message naming why a request failed. `fetch failed` hides the real reason
 * in `cause`, so that code is read out.
 * @param {Error} cause
 * @returns {string}
 */
export function why(cause) {
  if (cause?.name === 'AbortError') return 'the assistant took too long to answer'
  const under = cause?.cause
  if (under?.code) return `${cause.message} (${under.code})`
  if (cause?.code) return `${cause.message} (${cause.code})`
  return cause?.message || 'unknown'
}

// Probes /reply, not /health: health is answered by the web server and says nothing about the
// secret. The upstream checks the secret before the body, so an empty body costs nothing.
/** @returns {Promise<boolean>} */
async function knock() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REACH_TIMEOUT_MS)
  try {
    const upstream = await reach(`${AGENT_URL}/reply`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${AGENT_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    })
    if (fromTheRoute(upstream.status)) throw routeFault(upstream.status)
    return answering(upstream.status)
  } finally {
    clearTimeout(timer)
  }
}

// A wrong no hides the widget for everyone, so failed connections and gateway errors are retried.
// A refused secret is not, since asking again only doubles the cost of a real outage.
/** @returns {Promise<boolean>} */
async function reachable() {
  if (!WIRED) return false
  return knockedTwice(knock)
}

/**
 * Takes a knock function, retries connection failures once, and returns whether the assistant answered.
 * @param {() => Promise<boolean>} knockOn
 * @returns {Promise<boolean>}
 */
export async function knockedTwice(knockOn) {
  for (let ask = 0; ask < REACH_ASKS; ask += 1) {
    try {
      const answered = await knockOn()
      if (!answered) console.error('live-chat: probing: the assistant refused the credential')
      return answered
    } catch (cause) {
      console.error('live-chat: probing: %s', why(cause))
    }
    if (ask < REACH_ASKS - 1) await new Promise(rest => setTimeout(rest, REACH_RETRY_MS))
  }
  return false
}

// A failed notice is logged, never allowed to break the reply.
async function tell(notice) {
  if (!RESEND_API_KEY) return
  try {
    await sendNotice(notice, RESEND_API_KEY)
  } catch (cause) {
    console.error('live-chat: notifying: %s', cause.message)
  }
}

function leadNotice({ email, phone, entryPath, transcript, session }) {
  const rows = [
    ['Email', email || 'not given'],
    ['Phone', phone || 'not given'],
    ['Started on', entryPath || 'unknown'],
    ['Thread', session],
  ]
  return notice({
    label: 'Live chat lead',
    subject: `Live chat lead${email ? ` from ${email}` : ''}`,
    rows,
    body: transcript,
    ...(email ? { replyTo: email } : {}),
  })
}

function abuseNotice({ labels, entryPath, message, session, caller }) {
  const rows = [
    ['Caught', labels.join(', ')],
    ['Started on', entryPath || 'unknown'],
    ['Thread', session || 'none yet'],
    ['Connection', caller || 'not recorded'],
  ]
  return notice({
    label: 'Live chat',
    subject: `Live chat: ${labels.join(', ')} attempt`,
    rows,
    body: message,
  })
}

function outageNotice(said) {
  const rows = [
    ['Service', 'the live chat assistant'],
    ['Reached', AGENT_URL || '(no host configured)'],
  ]
  const body = [
    'The chat widget is answering visitors with the offline message and still taking addresses.',
    '',
    said,
  ].join('\n')
  return notice({
    label: 'Service',
    subject: 'Live chat assistant is not answering',
    rows,
    body,
  })
}

// Once per address for the life of the instance.
async function mailUnrecorded(message, { entryPath, transcript, session }) {
  const left = contactIn(message)
  const mark = left.email || left.phone
  if (!mark || MAILED.has(mark)) return
  MAILED.add(mark)
  await tell(leadNotice({ email: left.email, phone: left.phone, entryPath, transcript, session }))
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  // The widget asks this before drawing. Public and cached, since every visitor asks it once.
  if (request.method === 'GET') {
    // A branch build with no assistant says `wired: false` so it is not mistaken for a live outage.
    if (!WIRED && !LIVE_SITE) {
      response.setHeader('Cache-Control', `public, max-age=0, s-maxage=${REACH_FRESH_S}`)
      response.status(200).json({ up: false, wired: false })
      return
    }

    const up = await reachable()
    response.setHeader(
      'Cache-Control',
      up
        ? `public, max-age=0, s-maxage=${REACH_FRESH_S}, stale-while-revalidate=${REACH_FRESH_S * 2}`
        : `public, max-age=0, s-maxage=${REACH_DOWN_S}`
    )
    response.status(200).json({ up })
    return
  }

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    response.status(405).json({ error: 'GET or POST only' })
    return
  }

  const db = connect()
  if (!db) {
    response.status(503).json({ error: 'The assistant is not available right now.' })
    return
  }

  const address = callerAddress(request)
  if (!BURST.allows(address)) {
    response.setHeader('Retry-After', String(BURST.windowMs / 1000))
    response.status(429).json({ error: 'That is a lot of messages at once. Give it a moment.' })
    return
  }

  const body = readBody(request)

  const message = String(body.message || '').trim()
  if (!message) {
    response.status(400).json({ error: 'Nothing to send.' })
    return
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    response
      .status(400)
      .json({ error: 'That message is longer than the box takes. Trim it and send again.' })
    return
  }

  const asked = body.session ? String(body.session) : null
  if (asked && !UUID_SHAPE.test(asked)) {
    response.status(400).json({ error: 'That thread is not one I recognize.' })
    return
  }

  const entryPath = String(body.path || '').slice(0, 200) || null
  const caller = callerHash(
    address,
    process.env.LIVE_CHAT_PEPPER || process.env.SPEED_CHECK_PEPPER || process.env.CRON_SECRET
  )

  try {
    const [callerHour, callerDay, day, sessionTurns] = await Promise.all([
      caller ? countSince(db, Date.now() - HOUR_MS, caller) : 0,
      caller ? countSince(db, Date.now() - DAY_MS, caller) : 0,
      countSince(db, Date.now() - DAY_MS, null),
      asked ? turnsOn(db, asked) : 0,
    ])

    const counts = { callerHour, callerDay, day, sessionTurns }
    const full = overCeiling(counts)
    if (full) {
      response.setHeader('Retry-After', String(retryAfter(counts)))
      response.status(429).json({ error: full })
      return
    }
  } catch (cause) {
    // The burst limit and the upstream's own limit still hold, so don't refuse the visitor.
    console.error('live-chat: counting: %s', cause.message)
  }

  const read = screen(message)

  // Answered here so probing the widget spends nothing upstream.
  if (read.verdict === 'refuse') {
    await Promise.all([
      record(db, {
        session: asked,
        caller,
        entryPath,
        message,
        reply: REFUSAL,
        read,
        cost: 0,
      }),
      tell(
        abuseNotice({
          labels: read.labels,
          entryPath,
          message,
          session: asked,
          caller,
        })
      ),
    ])
    response.setHeader('Cache-Control', 'private, no-store')
    response.status(200).json({ reply: REFUSAL, session: asked })
    return
  }

  let answer = null
  let fault = null
  try {
    answer = await ask({ message, session: asked })
  } catch (cause) {
    fault = why(cause)
    console.error('live-chat: upstream: %s', fault)
  }

  if (fault) {
    if (Date.now() - outageToldAt > OUTAGE_QUIET_MS) {
      outageToldAt = Date.now()
      await tell(outageNotice(fault))
    }
    // No session id from upstream means no row, so the address goes by mail.
    await mailUnrecorded(message, {
      entryPath,
      transcript: `Visitor: ${message}\n\nThe assistant was offline when this arrived.`,
      session: asked || 'none',
    })
    response.setHeader('Cache-Control', 'private, no-store')
    response.status(200).json({ reply: OFFLINE, session: asked, offline: true })
    return
  }

  // A reply that recites the system prompt is replaced and reported.
  let reply = answer.reply
  if (leaked(reply)) {
    reply = REFUSAL
    read.labels.push('leak')
    await tell(
      abuseNotice({
        labels: ['leak'],
        entryPath,
        message,
        session: answer.session,
        caller,
      })
    )
  }

  const stored = await record(db, {
    session: answer.session,
    caller,
    entryPath,
    message,
    reply,
    read,
    cost: answer.cost,
  })

  if (read.verdict === 'watch') {
    await tell(
      abuseNotice({
        labels: read.labels,
        entryPath,
        message,
        session: answer.session,
        caller,
      })
    )
  }

  if (stored?.lead) await tell(leadNotice(stored.lead))

  // The write failed, so the lead goes by mail from what this turn holds.
  if (!stored) {
    await mailUnrecorded(message, {
      entryPath,
      transcript: `Visitor: ${message}\n\nAssistant: ${reply}\n\nThe exchange itself was not recorded.`,
      session: answer.session,
    })
  }

  response.setHeader('Cache-Control', 'private, no-store')
  response.status(200).json({ reply, session: answer.session })
}

async function turnsOn(db, session) {
  const { data } = await db
    .from('live_chat_sessions')
    .select('turns')
    .eq('id', session)
    .maybeSingle()
  return data?.turns || 0
}

// A turn with no session (a refusal before any upstream call) has nothing to attach to,
// so it is not recorded. Returns null on failure.
async function record(db, { session, caller, entryPath, message, reply, read, cost }) {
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
