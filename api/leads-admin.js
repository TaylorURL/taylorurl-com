/**
 * Console Inbox API: lists people who wrote in, reads one
 * conversation, marks a lead, and sends one reply. Sends take a single lead id, never a list.
 */

import { createHash } from 'node:crypto'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { tableMissing } from '../lib/services/db/RowService.js'
import { uuid } from '../lib/utils/db/FieldUtility.js'
import { SOURCES, SPINE } from '../lib/services/leads/LeadSpineService.js'
import { deliverable, suppressed } from '../lib/services/leads/LeadRecordService.js'
import { usableEmail } from '../lib/utils/leads/LeadAddressUtility.js'
import { TEMPLATE_LIMITS, unfilled } from '../lib/utils/leads/TemplateUtility.js'
import { leadLetter } from '../lib/utils/leads/LeadLetterUtility.js'
import { INBOX, sendNotice } from '../lib/services/mail/NoticeService.js'
import { BIO_NAME } from '../lib/utils/mail/BioUtility.js'

const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

// Rows are newest first, so the cap drops the oldest leads.
const LIST_ROWS = 500

const THREAD_ROWS = 100

const TEMPLATES = 'lead_templates'
const MESSAGES = 'lead_messages'
const SENT_COLUMNS = 'id, subject, body, sent_by, sent_at'

// Named rather than * so a column added later is not shown by accident.
const COLUMNS = [
  'id',
  'source',
  'source_ref',
  'email',
  'name',
  'phone',
  'business',
  'trade',
  'website',
  'town',
  'note',
  'brief',
  'first_seen',
  'last_seen',
  'contacted_at',
  'unsubscribed_at',
  'dismissed_at',
].join(', ')

const MARKS = {
  contacted: 'contacted_at',
  dismissed: 'dismissed_at',
}

// A row whose source is no longer named in SOURCES stays in the table but out of the Inbox.
const INBOX_SOURCES = new Set(Object.values(SOURCES))

/** Whether a lead belongs in the Inbox: someone who wrote in through one of the site's doors. */
export function inInbox(lead) {
  return INBOX_SOURCES.has(lead?.source)
}

// A missing table returns no templates rather than failing the whole Inbox.
async function readTemplates(db) {
  const { data, error } = await db
    .from(TEMPLATES)
    .select('id, name, subject, body')
    .order('created_at', { ascending: true })
  if (error) {
    if (tableMissing(error)) return []
    throw error
  }
  return data || []
}

const NOTHING = { leads: [], complete: true, templates: [] }

async function read(db, response) {
  const { data, error } = await db
    .from(SPINE)
    .select(COLUMNS)
    .order('last_seen', { ascending: false, nullsFirst: false })
    .limit(LIST_ROWS)

  if (error) {
    // A missing table answers empty so the console still draws the Inbox.
    if (tableMissing(error)) return response.status(200).json(NOTHING)
    throw error
  }

  const rows = data || []
  const templates = await readTemplates(db)
  const leads = rows.filter(inInbox)

  response.setHeader('Cache-Control', 'private, no-store')
  return response.status(200).json({
    leads: leads.map(({ brief, ...lead }) => ({
      ...lead,
      said: { at: lead.last_seen || lead.first_seen, text: enquiryText({ ...lead, brief }) },
    })),
    complete: rows.length < LIST_ROWS,
    templates,
  })
}

function sentEntry(row) {
  return {
    id: `sent-${row.id}`,
    from: 'us',
    kind: 'sent',
    at: row.sent_at,
    subject: row.subject,
    body: row.body,
    by: row.sent_by || null,
  }
}

async function sentFromHere(db, leadId) {
  const { data, error } = await db
    .from(MESSAGES)
    .select('id, subject, body, sent_by, sent_at')
    .eq('lead_id', leadId)
    .order('sent_at', { ascending: true })
    .limit(THREAD_ROWS)
  if (error) {
    if (tableMissing(error)) return []
    throw error
  }
  return (data || []).map(sentEntry)
}

// What the configurator writes for a skipped question.
const UNANSWERED = /^(?:not chosen|none given|none checked)$/i

/** Returns an enquiry's note, or its configurator answers minus skipped ones, or null. */
export function enquiryText(lead) {
  if (lead?.note) return lead.note
  if (!Array.isArray(lead?.brief)) return null
  const answers = lead.brief
    .filter(row => row?.label && row?.value && !UNANSWERED.test(String(row.value).trim()))
    .map(row => `${row.label}: ${row.value}`)
  return answers.length ? answers.join('\n') : null
}

function enquiryEntry(lead) {
  const body = enquiryText(lead)
  if (!body) return []
  return [
    {
      id: `note-${lead.id}`,
      from: 'them',
      kind: 'note',
      at: lead.last_seen || lead.first_seen,
      subject: null,
      body,
    },
  ]
}

const at = entry => (entry.at ? new Date(entry.at).getTime() : 0)

async function readConversation(db, leadId, response) {
  const { data: lead, error } = await db
    .from(SPINE)
    .select('id, note, brief, first_seen, last_seen')
    .eq('id', leadId)
    .maybeSingle()
  if (error) {
    if (tableMissing(error)) return response.status(200).json({ conversation: [] })
    throw error
  }
  if (!lead) return response.status(404).json({ error: 'That lead is not in the record.' })

  const sent = await sentFromHere(db, leadId)

  response.setHeader('Cache-Control', 'private, no-store')
  return response.status(200).json({
    conversation: [...enquiryEntry(lead), ...sent].sort((a, b) => at(a) - at(b)),
  })
}

// `on: false` clears the mark, so a misclick can be undone.
async function mark(db, request, response) {
  const body = readBody(request)
  const id = uuid(body.id)
  if (!id) return response.status(400).json({ error: 'Which lead?' })

  const column = typeof body.mark === 'string' ? MARKS[body.mark] : null
  if (!column) return response.status(400).json({ error: 'That is not a mark.' })

  const now = new Date().toISOString()
  const patch = { [column]: body.on === false ? null : now, updated_at: now }
  if (column === 'dismissed_at' && body.on === false) patch.dismissed_reason = null

  const { data, error } = await db.from(SPINE).update(patch).eq('id', id).select(COLUMNS).single()
  if (error) {
    if (tableMissing(error))
      return response.status(503).json({ error: 'The leads are not here yet.' })
    throw error
  }

  response.setHeader('Cache-Control', 'private, no-store')
  return response.status(200).json({ lead: data })
}

function draftField(value, limit) {
  if (typeof value !== 'string') return null
  const trimmed = value.replace(/\r\n/g, '\n').trim()
  if (!trimmed || trimmed.length > limit) return null
  return trimmed
}

// Unsubscribed and suppressed addresses are refused so an unsubscribe holds everywhere.
// Sends before recording: a lost record is better than a recorded message that never went.
async function send(db, account, body, response) {
  const id = uuid(body.id)
  if (!id) return response.status(400).json({ error: 'Which lead?' })

  const subject = draftField(body.subject, TEMPLATE_LIMITS.subject)
  const text = draftField(body.body, TEMPLATE_LIMITS.body)
  if (!subject || !text) {
    return response.status(400).json({ error: 'The message needs a subject and a body.' })
  }

  const standing = unfilled(`${subject}\n${text}`)
  if (standing.length) {
    return response.status(400).json({
      error: `Fill in ${standing.join(', ')} before it goes.`,
    })
  }

  if (!RESEND_API_KEY) {
    return response.status(503).json({ error: 'Mail is not configured here.' })
  }

  const { data: lead, error: whoFault } = await db
    .from(SPINE)
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle()
  if (whoFault) {
    if (tableMissing(whoFault))
      return response.status(503).json({ error: 'The leads are not here yet.' })
    throw whoFault
  }
  if (!lead) return response.status(404).json({ error: 'That lead is not in the record.' })

  const address = usableEmail(lead.email)
  if (!address || !deliverable(address)) {
    return response.status(400).json({ error: 'This lead has no address that can take mail.' })
  }
  if (lead.unsubscribed_at) {
    return response.status(400).json({ error: 'They unsubscribed. Nothing goes to them.' })
  }
  if (await suppressed(db, address)) {
    return response.status(400).json({ error: 'That address is on the suppression list.' })
  }

  const letter = leadLetter({ subject, body: text })
  const sendId = uuid(body.send_id)
  const providerId = await sendNotice(letter, RESEND_API_KEY, {
    from: `${BIO_NAME} <${INBOX}>`,
    to: [address],
    urgent: false,
    // The page keeps one id for a reply until it hears the reply went, so another try is not mailed
    // again. Without an id, a second press reads the same `contacted_at` and is dropped.
    idempotency: createHash('sha256')
      .update(JSON.stringify([id, sendId || lead.contacted_at, subject, text]))
      .digest('hex'),
  })

  // The provider answers a repeated send with the first one's id, which may already be on record.
  const { data: recorded } = providerId
    ? await db
        .from(MESSAGES)
        .select(SENT_COLUMNS)
        .eq('lead_id', id)
        .eq('provider_id', providerId)
        .limit(1)
        .maybeSingle()
    : { data: null }

  // Logged, not refused: the mail has already gone.
  const { data: message, error: recordFault } = recorded
    ? { data: recorded, error: null }
    : await db
        .from(MESSAGES)
        .insert({
          lead_id: id,
          template_id: uuid(body.template_id),
          sent_to: address,
          subject,
          body: text,
          sent_by: account.email || null,
          provider_id: providerId,
        })
        .select(SENT_COLUMNS)
        .single()
  if (recordFault && !tableMissing(recordFault)) {
    console.error('leads-admin: the send was not recorded: %s', recordFault.message)
  }

  // Moves on every send: the Inbox treats a lead as handled when the last answer is newer
  // than their last message.
  const answered = new Date().toISOString()
  const stamp = { contacted_at: answered, updated_at: answered }
  const { data: after, error: stampFault } = await db
    .from(SPINE)
    .update(stamp)
    .eq('id', id)
    .select(COLUMNS)
    .single()
  if (stampFault) {
    console.error('leads-admin: the answer was not stamped: %s', stampFault.message)
  }

  response.setHeader('Cache-Control', 'private, no-store')
  return response.status(200).json({
    lead: after || lead,
    message: message ? sentEntry(message) : null,
  })
}

async function act(db, account, request, response) {
  const body = readBody(request)
  if (body.action === 'send') return send(db, account, body, response)
  return response.status(400).json({ error: 'That is not a thing this can do.' })
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (!['GET', 'PATCH', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, PATCH, POST')
    return response.status(405).json({ error: 'GET, PATCH or POST only' })
  }

  const wired = connect()
  if (!wired) return response.status(503).json({ error: 'The database is not configured here.' })

  const account = await authorizeAdmin(wired, request.headers.authorization)
  if (account.status) return response.status(account.status).json({ error: account.error })

  try {
    if (request.method === 'PATCH') return await mark(wired.db, request, response)
    if (request.method === 'POST') return await act(wired.db, account, request, response)
    const leadId = uuid(request.query?.lead)
    if (leadId) return await readConversation(wired.db, leadId, response)
    return await read(wired.db, response)
  } catch (cause) {
    console.error('leads-admin: %s', cause.message)
    return response.status(500).json({ error: 'The leads could not be read.' })
  }
}
