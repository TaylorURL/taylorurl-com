/**
 * Console Inbox API: lists people who wrote in (automated replies left out), reads one
 * conversation, marks a lead, and sends one reply. Sends take a single lead id, never a list.
 */

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { tableMissing } from '../lib/services/db/RowService.js'
import { uuid } from '../lib/utils/db/FieldUtility.js'
import { SOURCES, SPINE } from '../lib/services/leads/LeadSpineService.js'
import { deliverable, suppressed, usableEmail } from '../lib/services/leads/LeadRecordService.js'
import { TEMPLATE_LIMITS, unfilled } from '../lib/utils/leads/TemplateUtility.js'
import { leadLetter } from '../lib/utils/leads/LeadLetterUtility.js'
import { newText } from '../lib/utils/outreach/sending/ReplyUtility.js'
import { isAutomated } from '../lib/utils/outreach/DailyReportUtility.js'
import { INBOX, sendNotice } from '../lib/services/mail/NoticeService.js'
import { BIO_NAME } from '../lib/utils/mail/BioUtility.js'

const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

// Rows are newest first, so the cap drops the oldest leads.
const LIST_ROWS = 500

const THREAD_ROWS = 100

// Keeps the query URL a sane length.
const PROSPECT_BATCH = 100

// Characters of reply text kept per row.
const SAID_LIMIT = 1200

// The line a phone's mail app adds under what was typed.
const SIGN_OFF =
  /^(?:get outlook for (?:ios|android)|sent from my (?:iphone|ipad|android|phone|galaxy))\b.*$/i

const TEMPLATES = 'lead_templates'
const MESSAGES = 'lead_messages'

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
  'replied_at',
  'unsubscribed_at',
  'dismissed_at',
].join(', ')

const MARKS = {
  contacted: 'contacted_at',
  dismissed: 'dismissed_at',
}

function prospectOf(lead) {
  return lead?.source === SOURCES.outreachReply ? uuid(lead.source_ref) : null
}

/** Returns the typed part of a reply (no quoted copy or phone sign-off), or null. */
export function ownWords(body) {
  const text = newText(body)
    .split('\n')
    .map(line => line.trimEnd())
    .filter(line => !SIGN_OFF.test(line.trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text ? text.slice(0, SAID_LIMIT) : null
}

// Rechecks with the current filter: older rows keep the verdict they were filed under.
function written(row) {
  if (row.direction !== 'inbound') return true
  return !isAutomated({ intent: row.intent, subject: row.subject, body: row.body_text })
}

// The spine's excerpt is often the quoted letter, so the newest person-written reply is read
// instead. A prospect in `heard` but not in `said` only got machine replies.
async function lastWords(db, leads) {
  const prospects = [...new Set(leads.map(prospectOf).filter(Boolean))]
  const said = new Map()
  const heard = new Set()
  for (let at = 0; at < prospects.length; at += PROSPECT_BATCH) {
    const { data, error } = await db
      .from('outreach_messages')
      .select('prospect_id, direction, intent, subject, body_text, sent_at, created_at')
      .eq('direction', 'inbound')
      .eq('status', 'received')
      .in('prospect_id', prospects.slice(at, at + PROSPECT_BATCH))
      .order('created_at', { ascending: false })
    if (error) {
      if (tableMissing(error)) return { said, heard }
      throw error
    }
    for (const row of data || []) {
      heard.add(row.prospect_id)
      if (said.has(row.prospect_id) || !written(row)) continue
      said.set(row.prospect_id, {
        at: row.sent_at || row.created_at,
        text: ownWords(row.body_text),
      })
    }
  }
  return { said, heard }
}

/**
 * Whether a lead belongs in the Inbox. Replies filed before the mailbox kept a copy are judged
 * on the row's excerpt. Calls belong to the Call List.
 */
export function inInbox(lead, { said, heard }) {
  if (lead.source === SOURCES.call) return false
  if (lead.source !== SOURCES.outreachReply) return true
  const prospect = prospectOf(lead)
  if (said.has(prospect)) return true
  if (heard.has(prospect)) return false
  return Boolean(lead.note) && !isAutomated({ intent: null, subject: null, body: lead.note })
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
  const [words, templates] = await Promise.all([lastWords(db, rows), readTemplates(db)])
  const leads = rows.filter(lead => inInbox(lead, words))

  response.setHeader('Cache-Control', 'private, no-store')
  return response.status(200).json({
    leads: leads.map(({ brief, ...lead }) => ({
      ...lead,
      said:
        lead.source === SOURCES.outreachReply
          ? (words.said.get(prospectOf(lead)) ?? null)
          : { at: lead.last_seen || lead.first_seen, text: enquiryText({ ...lead, brief }) },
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

// Drafts, refused letters and bounces are left out: the prospect never read them.
async function outreachThread(db, prospectId) {
  const { data, error } = await db
    .from('outreach_messages')
    .select('id, direction, intent, subject, body_text, sent_at, created_at')
    .eq('prospect_id', prospectId)
    .in('status', ['sent', 'received'])
    .order('created_at', { ascending: true })
    .limit(THREAD_ROWS)
  if (error) {
    if (tableMissing(error)) return []
    throw error
  }
  return (data || []).filter(written).map(row => {
    const theirs = row.direction === 'inbound'
    return {
      id: `mail-${row.id}`,
      from: theirs ? 'them' : 'us',
      kind: 'mail',
      at: row.sent_at || row.created_at,
      subject: row.subject,
      body: theirs ? ownWords(row.body_text) || '' : row.body_text || '',
    }
  })
}

// New-business letters live in their own table; without them the thread would open on a reply
// to a letter it never showed.
async function newBusinessLetters(db, prospectId) {
  const { data: companies, error } = await db
    .from('new_business_leads')
    .select('id')
    .eq('prospect_id', prospectId)
    .limit(5)
  if (error) {
    if (tableMissing(error)) return []
    throw error
  }
  if (!companies?.length) return []

  const { data, error: letterFault } = await db
    .from('new_business_messages')
    .select('id, subject, body_text, sent_at')
    .in(
      'lead_id',
      companies.map(row => row.id)
    )
    .eq('status', 'sent')
    .order('sent_at', { ascending: true })
    .limit(THREAD_ROWS)
  if (letterFault) {
    if (tableMissing(letterFault)) return []
    throw letterFault
  }
  return (data || []).map(row => ({
    id: `new-business-${row.id}`,
    from: 'us',
    kind: 'mail',
    at: row.sent_at,
    subject: row.subject,
    body: row.body_text || '',
  }))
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
    .select('id, source, source_ref, note, brief, first_seen, last_seen')
    .eq('id', leadId)
    .maybeSingle()
  if (error) {
    if (tableMissing(error)) return response.status(200).json({ conversation: [] })
    throw error
  }
  if (!lead) return response.status(404).json({ error: 'That lead is not in the record.' })

  const prospectId = prospectOf(lead)
  const [mail, letters, sent] = await Promise.all([
    prospectId ? outreachThread(db, prospectId) : [],
    prospectId ? newBusinessLetters(db, prospectId) : [],
    sentFromHere(db, leadId),
  ])

  // Rows older than the mailbox copy only have the excerpt, so show that instead.
  const theirs = mail.some(entry => entry.from === 'them') ? [] : enquiryEntry(lead)

  response.setHeader('Cache-Control', 'private, no-store')
  return response.status(200).json({
    conversation: [...theirs, ...mail, ...letters, ...sent].sort((a, b) => at(a) - at(b)),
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
  const providerId = await sendNotice(letter, RESEND_API_KEY, {
    from: `${BIO_NAME} <${INBOX}>`,
    to: [address],
    urgent: false,
  })

  // Logged, not refused: the mail has already gone.
  const templateId = uuid(body.template_id)
  const { data: message, error: recordFault } = await db
    .from(MESSAGES)
    .insert({
      lead_id: id,
      template_id: templateId,
      sent_to: address,
      subject,
      body: text,
      sent_by: account.email || null,
      provider_id: providerId,
    })
    .select('id, subject, body, sent_by, sent_at')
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
