// Ad-form leads posted by the script watching the ad platform. Retries and duplicate
// deliveries land on the same row: the merge is keyed on contact details, not the call.

import { timingSafeEqual } from 'node:crypto'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import { connect } from '../lib/services/db/DBClientService.js'
import { notice, sendNotice } from '../lib/services/mail/NoticeService.js'
import { replyAddressFor } from '../lib/utils/leads/RelayUtility.js'
import { SOURCES, keepLead } from '../lib/services/leads/LeadSpineService.js'

const AD_LEAD_SECRET = process.env.AD_LEAD_SECRET || ''
const RESEND_API_KEY = process.env.RESEND_API_KEY || ''
const SITE_URL = process.env.SITE_URL || 'https://www.taylorurl.com'

// Low on purpose: headroom is for a script catching up after an outage.
const postWindow = callerWindow({ limit: 60, windowMs: 10 * 60 * 1000 })

const UNAUTHORIZED = 'That secret does not open this door.'

// Constant-time compare: a plain === leaks the secret one character at a time.
function invited(request) {
  if (!AD_LEAD_SECRET) return false
  const header = request.headers.authorization || ''
  if (!header.startsWith('Bearer ')) return false

  const presented = Buffer.from(header.slice(7).trim())
  const held = Buffer.from(AD_LEAD_SECRET)
  // timingSafeEqual throws on unequal lengths; the length is not worth hiding.
  if (presented.length !== held.length) return false
  return timingSafeEqual(presented, held)
}

// Ad form field names change when a form is rebuilt, so each value is read from several spellings.
function fieldFrom(body, names) {
  for (const name of names) {
    const value = body?.[name]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

async function announce({ name, email, phone, form, campaign, lead }) {
  if (!RESEND_API_KEY) return
  try {
    const drawn = notice({
      label: 'Paid ad',
      subject: `${name || email || phone} asked for a quote`,
      rows: [
        ['Name', name || 'Not given'],
        ['Address', email || 'Not given'],
        ['Phone', phone || 'Not given'],
        ['Form', form || 'Not given'],
        ['Campaign', campaign || 'Not given'],
      ],
      replyTo: email || undefined,
      link: {
        label: 'Open the Inbox',
        url: `${SITE_URL}/console/inbox?view=enquiries${lead?.id ? `&lead=${lead.id}` : ''}`,
      },
    })
    // The reply header points at the relay so replies get filed on their way to the lead.
    await sendNotice(
      { ...drawn, replyTo: replyAddressFor({ id: lead?.id, name: name || email }, email) },
      RESEND_API_KEY
    )
  } catch (cause) {
    // The row is already saved; a failed notice loses only the alert, not the lead.
    console.error('ad-lead: the notice did not send: %s', cause.message)
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: 'POST only' })
  }

  if (!postWindow.allows(callerAddress(request))) {
    return response.status(429).json({ error: 'Too many at once.' })
  }
  if (!invited(request)) return response.status(401).json({ error: UNAUTHORIZED })

  const wired = connect()
  if (!wired) return response.status(503).json({ error: 'The database is not configured here.' })

  const body = readBody(request)
  const name = fieldFrom(body, ['name', 'full_name', 'fullName'])
  const email = fieldFrom(body, ['email', 'email_address'])
  const phone = fieldFrom(body, ['phone', 'phone_number', 'phoneNumber'])
  const form = fieldFrom(body, ['form', 'form_name', 'formName'])
  const campaign = fieldFrom(body, ['campaign', 'campaign_name', 'campaignName'])
  const platform = fieldFrom(body, ['platform', 'source']) || 'facebook'

  // No email and no phone means an abandoned form: answer ok, the script did nothing wrong.
  if (!email && !phone) return response.status(200).json({ ok: true })

  const lead = await keepLead(
    {
      source: SOURCES.ad,
      ref: fieldFrom(body, ['id', 'lead_id', 'leadId']),
      email,
      name,
      phone,
      business: fieldFrom(body, ['business', 'company', 'business_name']),
      trade: fieldFrom(body, ['trade', 'industry', 'business_type']),
      note: fieldFrom(body, ['message', 'note', 'comments']),
      campaign: {
        utm_source: platform,
        utm_medium: 'paid',
        utm_campaign: campaign,
        utm_content: form,
      },
    },
    wired.db
  )

  // Notify on first delivery only, so duplicates do not alert twice.
  if (lead?.fresh) await announce({ name, email, phone, form, campaign, lead })

  response.setHeader('Cache-Control', 'private, no-store')
  return response.status(200).json({ ok: true })
}
