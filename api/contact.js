// Takes the enquiry forms and sends them through Resend, with the sender on Reply-To. Fields are checked
// again here because browser checks can be skipped. enquiry_attribution stores the campaign, never the sender.

import { createHash } from 'node:crypto'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { uuid } from '../lib/utils/db/FieldUtility.js'
import { createClient } from '@supabase/supabase-js'
import { questionsFor } from '../lib/utils/enquiries/QuestionUtility.js'
import { markLead } from '../lib/services/leads/LeadRecordService.js'
import {
  SOURCES,
  keepLead,
  markLead as markSpineLead,
} from '../lib/services/leads/LeadSpineService.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import {
  INK,
  INK_FAINT,
  INK_SOFT,
  SANS,
  eyebrowMark,
  page,
  rule,
} from '../lib/utils/mail/FrameUtility.js'
import { escapeHtml } from '../lib/utils/mail/EscapeUtility.js'
import { block, line, sendNotice } from '../lib/services/mail/NoticeService.js'
import { replyAddressFor } from '../lib/utils/leads/RelayUtility.js'
import { CAMPAIGN_FIELDS } from '../src/services/leads/CampaignService.js'

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

const sendWindow = callerWindow({ limit: 5, windowMs: 15 * 60 * 1000 })

// Too-long fields are cut, not refused: the sender did not choose the length of a paste.
const LIMITS = {
  name: 120,
  email: 200,
  company: 160,
  projectType: 60,
  addOns: 400,
  contactMethod: 20,
  phone: 40,
  message: 5000,
  form: 20,
  path: 200,
  tag: 200,
  referrer: 300,
}

// What the sender filled in, apart from what the page adds.
const TYPED_FIELDS = [
  'form',
  'name',
  'email',
  'company',
  'projectType',
  'addOns',
  'contactMethod',
  'phone',
  'message',
]

// A fixed set, so form counts stay clean.
const FORMS = new Set(['contact', 'start', 'tools'])
const DEFAULT_FORM = 'contact'

// A fixed set: the reply channel decides how the enquiry is answered.
const CONTACT_METHODS = new Set(['either', 'email', 'phone'])
const DEFAULT_CONTACT_METHOD = 'either'

export const METHOD_LABELS = {
  either: 'Either is fine',
  email: 'Email',
  phone: 'Phone call',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * The campaign block, or null when there is no utm_source (no campaign was run).
 * @param {object} campaign
 * @returns {object|null}
 */
export function campaignFrom(campaign) {
  if (!campaign || typeof campaign !== 'object') return null
  const source = line(campaign.utm_source, LIMITS.tag)
  if (!source) return null

  const found = {}
  for (const field of CAMPAIGN_FIELDS) found[field] = line(campaign[field], LIMITS.tag)
  found.utm_source = source
  return found
}

/**
 * The referrer URL, or ''. Strangers control it, so it is shown as text, never as a link.
 * @param {*} value
 * @returns {string}
 */
export function referrerFrom(value) {
  const held = line(value, LIMITS.referrer)
  return /^https?:\/\/\S+$/.test(held) ? held : ''
}

/**
 * Where the enquiry came from: the campaign, else the referrer, else Direct.
 * @param {object} enquiry
 * @returns {string}
 */
export function describeArrival({ campaign, referrer } = {}) {
  if (campaign) {
    const route = [campaign.utm_source, campaign.utm_medium, campaign.utm_campaign]
      .filter(Boolean)
      .join(' / ')
    return campaign.utm_content ? `${route} - tag ${campaign.utm_content}` : route
  }
  return referrer || 'Direct'
}

function faultIn(enquiry) {
  if (enquiry.name.length < 2) return 'Enter your name.'
  if (!EMAIL_PATTERN.test(enquiry.email)) return 'That email address does not look right.'
  if (enquiry.message.length < 10) return 'Tell me what you need, in a sentence or two.'
  if (enquiry.contactMethod === 'phone' && enquiry.phone.length < 7) {
    return 'Add a phone number if you want a call back.'
  }
  return null
}

function answerTo(enquiry, field) {
  if (field === 'contactMethod') return METHOD_LABELS[enquiry.contactMethod]
  if (field === 'addOns') return enquiry.addOns || 'None picked'
  return enquiry[field] || 'Not given'
}

// Labels are the form's own questions, so rewording the page rewords the email. Questions the form
// never asked get no row, or 'Not given' would read as withheld.
function readings(enquiry) {
  const rows = []
  for (const [field, question] of Object.entries(questionsFor(enquiry.form))) {
    if (field === 'message') continue
    rows.push([question, answerTo(enquiry, field)])
  }
  rows.push(['Came from', describeArrival(enquiry)])
  return rows
}

// Questions ending in '?' take no colon.
function said(label) {
  return label.endsWith('?') ? label : `${label}:`
}

export function textBody(enquiry) {
  const asked = questionsFor(enquiry.form)
  return [
    ...readings(enquiry).map(([label, value]) => `${said(label)} ${value}`),
    '',
    said(asked.message),
    enquiry.message,
  ].join('\n')
}

export function htmlBody(enquiry) {
  const asked = questionsFor(enquiry.form)
  const rows = readings(enquiry)
    .map(
      ([label, value]) =>
        `<tr>
          <td style="padding:6px 20px 6px 0;font-family:${SANS};font-size:13px;line-height:1.5;color:${INK_FAINT};white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:6px 0;font-family:${SANS};font-size:15px;line-height:1.5;color:${INK};vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('')

  const content = `
    <tr><td style="padding:28px 32px 0 32px;">${eyebrowMark('New Enquiry')}</td></tr>
    <tr><td style="padding:16px 32px 0 32px;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${rows}</table>
    </td></tr>
    <tr><td style="padding:20px 32px 0 32px;">${rule()}</td></tr>
    <tr><td style="padding:20px 32px 0 32px;font-family:${SANS};font-size:13px;line-height:1.5;color:${INK_FAINT};">${escapeHtml(asked.message)}</td></tr>
    <tr><td style="padding:6px 32px 32px 32px;font-family:${SANS};font-size:15px;line-height:1.7;color:${INK_SOFT};white-space:pre-wrap;">${escapeHtml(enquiry.message)}</td></tr>`

  return page({
    title: 'New enquiry',
    preheader: `${enquiry.name} — ${enquiry.company || 'no business given'}`,
    content,
  })
}

/**
 * The mail key for one enquiry, or null when the page sent no id. The page keeps its id until it
 * hears the enquiry went, so another try after a lost answer carries the same key. The typed fields
 * are in it too, so a changed enquiry is never taken for a repeat.
 */
function mailKey(sendId, enquiry) {
  if (!sendId) return null
  return createHash('sha256')
    .update(JSON.stringify(['enquiry', sendId, ...TYPED_FIELDS.map(field => enquiry[field])]))
    .digest('hex')
}

// Upstream errors are logged, not returned: they name account details. Reply-To is the relay address
// when the lead row exists, so replies get filed; otherwise the sender's own address.
function deliver(enquiry, key, lead, sendId) {
  return sendNotice(
    {
      subject: `Website enquiry from ${enquiry.name} (${METHOD_LABELS[enquiry.contactMethod]})`,
      text: textBody(enquiry),
      html: htmlBody(enquiry),
      replyTo: replyAddressFor({ id: lead?.id, name: enquiry.name }, enquiry.email),
    },
    key,
    { urgent: false, idempotency: mailKey(sendId, enquiry) }
  )
}

/**
 * Files where a delivered enquiry came from. Logs failures instead of throwing; no service key files nothing.
 * @param {object} enquiry
 * @param {object|null} [db] service-role client, or null to build one
 * @returns {Promise<boolean>} whether a row was written
 */
export async function recordAttribution(enquiry, db = connect()) {
  if (!db) return false
  const { error } = await db.from('enquiry_attribution').insert({
    form: enquiry.form,
    path: enquiry.path || null,
    ...(enquiry.campaign || {}),
  })
  if (error) {
    console.error('contact: the enquiry was delivered but not filed: %s', error.message)
    return false
  }
  return true
}

function connect() {
  if (!SERVICE_KEY) return null
  return createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function describe(error) {
  if (error && error.name === 'AbortError') return 'resend timed out'
  if (error && error.message) return error.message
  return 'resend unreachable'
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    response.status(405).json({ error: 'POST only' })
    return
  }

  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.error('contact: RESEND_API_KEY is not set')
    response.status(503).json({ error: 'The contact form is not available right now.' })
    return
  }

  const body = readBody(request)
  const enquiry = {
    name: line(body.name, LIMITS.name),
    email: line(body.email, LIMITS.email),
    company: line(body.company, LIMITS.company),
    projectType: line(body.projectType, LIMITS.projectType),
    addOns: line(body.addOns, LIMITS.addOns),
    contactMethod: CONTACT_METHODS.has(body.contactMethod)
      ? body.contactMethod
      : DEFAULT_CONTACT_METHOD,
    phone: line(body.phone, LIMITS.phone),
    message: block(body.message, LIMITS.message),
    form: FORMS.has(body.form) ? body.form : DEFAULT_FORM,
    path: line(body.path, LIMITS.path),
    campaign: campaignFrom(body.campaign),
    referrer: referrerFrom(body.referrer),
  }

  // Checked before the rate window, so a typo does not use up one of five attempts.
  const fault = faultIn(enquiry)
  if (fault) {
    response.status(400).json({ error: fault })
    return
  }

  if (!sendWindow.allows(callerAddress(request))) {
    response.setHeader('Retry-After', String(sendWindow.windowMs / 1000))
    response.status(429).json({ error: 'Too many messages from this connection. Try again later.' })
    return
  }

  // Before delivery because the notice's relay address is the row id. keepLead never throws;
  // on failure the notice carries the sender's own address.
  const lead = await keepLead({
    source: enquiry.form === 'tools' ? SOURCES.tools : SOURCES.contact,
    email: enquiry.email,
    name: enquiry.name,
    phone: enquiry.phone,
    business: enquiry.company,
    trade: enquiry.projectType,
    note: enquiry.message,
    campaign: enquiry.campaign,
    referrer: enquiry.referrer,
    path: enquiry.path,
  })

  try {
    await deliver(enquiry, key, lead, uuid(body.send_id))
  } catch (error) {
    console.error('contact: %s', describe(error))
    response.status(502).json({ error: 'The message could not be sent. Please try again.' })
    return
  }

  // After delivery, so a database failure costs the figure, not the enquiry.
  await recordAttribution(enquiry)

  // Start-page senders may already be in start_leads; only the email links them, since attribution holds none.
  if (enquiry.form === 'start') await markLead('enquired', enquiry.email)
  await markSpineLead('enquired', { email: enquiry.email })

  response.setHeader('Cache-Control', 'private, no-store')
  response.status(200).json({ ok: true })
}
