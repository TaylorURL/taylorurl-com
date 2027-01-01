// Resend inbound webhook: a studio reply to a relay address is saved in lead_messages, then sent
// on to the lead. Saving first means a Resend retry never forwards twice.

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { rawBody } from '../lib/utils/http/BodyUtility.js'
import { timedFetch } from '../lib/services/http/TimedFetchService.js'
import { alreadySent } from '../lib/utils/mail/RepeatSendUtility.js'
import { signedByResend } from '../lib/utils/mail/WebhookUtility.js'
import { connect } from '../lib/services/db/DBClientService.js'
import { tableMissing } from '../lib/services/db/RowService.js'
import { SPINE, ownAddress } from '../lib/services/leads/LeadSpineService.js'
import { usableEmail } from '../lib/utils/leads/LeadAddressUtility.js'
import { forwardFrom, leadIdFrom, senderNameFrom } from '../lib/utils/leads/RelayUtility.js'

const RESEND_API_KEY = process.env.RESEND_API_KEY || ''
const SIGNING_SECRET = process.env.LEAD_REPLY_WEBHOOK_SECRET || ''
const RESEND = 'https://api.resend.com'
const MESSAGES = 'lead_messages'
/** Matches the column checks on lead_messages. */
const LIMITS = { subject: 200, body: 5000 }
const NO_SUBJECT = 'No subject'
const NO_TEXT = 'The message carried no text.'
const FETCH_TIMEOUT_MS = 15_000
const SEND_TIMEOUT_MS = 20_000

// Raw bytes: the signature covers what was sent, not what a parser made of it.
export const config = { api: { bodyParser: false } }

function clip(value, limit, fallback) {
  const text = typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : ''
  return text ? text.slice(0, limit) : fallback
}

/** Plain text from an HTML body, for replies with no text part. */
function wordsOf(html) {
  if (typeof html !== 'string') return ''
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim()
}

/** Scrubs the key from error text; `sent` on the error means the mail had already gone. */
async function resend(path, init = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const answer = await timedFetch(
    `${RESEND}${path}`,
    {
      ...init,
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    },
    timeoutMs
  )
  const said = await answer.text().catch(() => '')
  if (!answer.ok) {
    const refusal = new Error(
      `resend answered ${answer.status} on ${path}: ${said.replaceAll(RESEND_API_KEY, '[redacted]').slice(0, 300)}`
    )
    refusal.sent = alreadySent(answer.status, said)
    throw refusal
  }
  try {
    return JSON.parse(said)
  } catch {
    return {}
  }
}

async function attachmentsOn(emailId, listed) {
  const carried = []
  for (const entry of Array.isArray(listed) ? listed : []) {
    if (!entry?.id) continue
    const file = await resend(
      `/emails/receiving/${encodeURIComponent(emailId)}/attachments/${encodeURIComponent(entry.id)}`
    )
    if (!file?.download_url) continue
    carried.push({
      filename: file.filename || entry.filename || 'attachment',
      path: file.download_url,
      ...(file.content_type ? { content_type: file.content_type } : {}),
      ...(file.content_id ? { content_id: String(file.content_id).replace(/^<|>$/g, '') } : {}),
    })
  }
  return carried
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: 'POST only' })
  }
  response.setHeader('Cache-Control', 'private, no-store')

  const body = await rawBody(request)
  if (!signedByResend(request.headers, body, SIGNING_SECRET)) {
    return response.status(401).json({ error: 'not authorized' })
  }

  let event = null
  try {
    event = JSON.parse(body)
  } catch {
    return response.status(400).json({ error: 'body is not JSON' })
  }
  if (event?.type !== 'email.received') return response.status(200).json({ ignored: 'type' })

  const data = event.data || {}
  const reached = [...(data.to || []), ...(data.cc || []), ...(data.received_for || [])]
  const leadId = leadIdFrom(reached)
  if (!leadId) return response.status(200).json({ ignored: 'no lead on the address' })

  // Only studio addresses may reply through the relay; bounces and strangers are dropped.
  const sender = usableEmail(data.from)
  if (!sender || !ownAddress(sender)) {
    console.error(
      'lead-reply: %s wrote to a relay address and was not passed on',
      sender || 'no sender'
    )
    return response.status(200).json({ ignored: 'sender' })
  }
  if (!RESEND_API_KEY) return response.status(503).json({ error: 'Mail is not configured here.' })

  const wired = connect()
  if (!wired) return response.status(503).json({ error: 'The database is not configured here.' })
  const db = wired.db

  try {
    const { data: lead, error: whoFault } = await db
      .from(SPINE)
      .select('id, email, name, contacted_at')
      .eq('id', leadId)
      .maybeSingle()
    if (whoFault) {
      if (tableMissing(whoFault)) return response.status(200).json({ ignored: 'no leads table' })
      throw whoFault
    }
    if (!lead) return response.status(200).json({ ignored: 'no such lead' })

    const messageId =
      typeof data.message_id === 'string' && data.message_id ? data.message_id : null
    if (messageId) {
      const { data: filed, error: filedFault } = await db
        .from(MESSAGES)
        .select('id')
        .eq('lead_id', lead.id)
        .eq('provider_id', messageId)
        .limit(1)
      if (filedFault && !tableMissing(filedFault)) throw filedFault
      if (filed?.length) return response.status(200).json({ repeat: true })
    }

    const full = await resend(
      `/emails/receiving/${encodeURIComponent(data.email_id)}?html_format=cid`
    )
    const text = typeof full.text === 'string' && full.text.trim() ? full.text : ''
    const html = typeof full.html === 'string' && full.html.trim() ? full.html : ''
    const subject = clip(full.subject ?? data.subject, LIMITS.subject, NO_SUBJECT)
    const record = clip(text || wordsOf(html), LIMITS.body, NO_TEXT)
    const at = data.created_at ? new Date(data.created_at).toISOString() : new Date().toISOString()

    const { data: claim, error: claimFault } = await db
      .from(MESSAGES)
      .insert({
        lead_id: lead.id,
        sent_to: lead.email || sender,
        subject,
        body: record,
        sent_by: sender,
        provider_id: messageId,
        sent_at: at,
      })
      .select('id')
      .single()
    if (claimFault && !tableMissing(claimFault)) throw claimFault

    const to = usableEmail(lead.email)
    // Skip forwarding when the lead was already on the To or Cc line, or they get it twice.
    const reachedDirectly = to && reached.some(value => usableEmail(value) === to)
    let forwarded = false

    if (to && !reachedDirectly) {
      try {
        await resend(
          '/emails',
          {
            method: 'POST',
            // Two deliveries of one event can both get here before either is on file.
            headers: { 'Idempotency-Key': `lead-reply-${data.email_id}` },
            body: JSON.stringify({
              from: forwardFrom(sender, senderNameFrom(full.headers)),
              to: [to],
              reply_to: sender,
              subject: full.subject || subject,
              ...(text ? { text } : {}),
              ...(html ? { html } : {}),
              ...(!text && !html ? { text: record } : {}),
              attachments: await attachmentsOn(data.email_id, full.attachments),
            }),
          },
          SEND_TIMEOUT_MS
        )
        forwarded = true
      } catch (cause) {
        // Attachment links can differ on each read, so a retry of a mail that went is refused.
        if (!cause.sent) {
          // Remove the claim so Resend's retry after the 502 starts clean.
          if (claim?.id) await db.from(MESSAGES).delete().eq('id', claim.id)
          throw cause
        }
        forwarded = true
      }
    }

    if (!lead.contacted_at) {
      const { error: stampFault } = await db
        .from(SPINE)
        .update({ contacted_at: at, updated_at: new Date().toISOString() })
        .eq('id', lead.id)
        .is('contacted_at', null)
      if (stampFault)
        console.error('lead-reply: the answer was not stamped: %s', stampFault.message)
    }

    return response.status(200).json({ lead: lead.id, filed: true, forwarded })
  } catch (cause) {
    console.error('lead-reply: %s', cause.message)
    return response.status(502).json({ error: 'The reply was not passed on.' })
  }
}
