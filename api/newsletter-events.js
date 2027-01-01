// Resend webhook for newsletter events. Bounces and spam reports block the address on every list.

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { rawBody } from '../lib/utils/http/BodyUtility.js'
import { stillHolding } from '../lib/services/db/RowService.js'
import { same, signedByResend } from '../lib/utils/mail/WebhookUtility.js'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gujgtjqqurildqurpffh.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const SHARED_SECRET = process.env.NEWSLETTER_WEBHOOK_SECRET || ''
const SIGNING_SECRET = process.env.RESEND_WEBHOOK_SECRET || ''

// Raw bytes, because the signature covers the exact body sent, not the parsed object.
export const config = { api: { bodyParser: false } }

/** Whether Resend's signature matches the body, checked with this webhook's secret. */
export function signed(headers, body, secret = SIGNING_SECRET) {
  return signedByResend(headers, body, secret)
}

// Two events for one row can overlap, so a write that lost the race throws: the 500 brings the
// event back, and it is counted from the row as it now stands.
function landed({ data, error }) {
  if (error) throw new Error(error.message)
  if (data?.length === 0) throw new Error('another event changed the row first')
}

const COUNTED = { 'email.opened': 'open_count', 'email.clicked': 'click_count' }

// Signup confirmations have no send row but still carry an address, which is enough to
// suppress a bounce or complaint.
async function sendFor(db, providerId) {
  if (!providerId) return null
  const { data, error } = await db
    .from('newsletter_sends')
    .select(
      'id, subscriber_id, opened_at, open_count, clicked_at, click_count, ' +
        'delivered_at, bounced_at, complained_at'
    )
    .eq('provider_id', providerId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

// Keeps the reason an address already has.
async function suppress(db, email, reason, note) {
  if (!email) return
  const { error } = await db
    .from('suppression')
    .upsert({ email, reason, note }, { onConflict: 'email', ignoreDuplicates: true })
  if (error) console.error('newsletter-events suppress: %s', error.message)
}

/**
 * Records one event. The first timestamp is never moved; the latest timestamp and the count
 * change on every event.
 */
export async function apply(db, event) {
  const type = String(event?.type || '')
  const data = event?.data || {}
  const at = event?.created_at ? new Date(event.created_at).toISOString() : new Date().toISOString()
  const email = String(data.to?.[0] || data.email || '').toLowerCase() || null

  const message = await sendFor(db, data.email_id)
  const patch = {}

  if (type === 'email.delivered') {
    if (message?.delivered_at) return 'repeat'
    patch.delivered_at = at
  } else if (type === 'email.opened') {
    patch.opened_at = message?.opened_at ?? at
    patch.last_open_at = at
    patch.open_count = (message?.open_count ?? 0) + 1
  } else if (type === 'email.clicked') {
    patch.clicked_at = message?.clicked_at ?? at
    patch.last_click_at = at
    patch.click_count = (message?.click_count ?? 0) + 1
  } else if (type === 'email.bounced') {
    patch.bounced_at = message?.bounced_at ?? at
    await markSubscriber(db, email, {
      status: 'bounced',
      last_bounce_at: at,
      bump: 'bounce_count',
    })
    await suppress(db, email, 'bounced', `newsletter: ${data.bounce?.subType || 'bounce'}`)
  } else if (type === 'email.complained') {
    patch.complained_at = message?.complained_at ?? at
    await markSubscriber(db, email, { status: 'complained', complained_at: at })
    await suppress(db, email, 'complained', 'newsletter: marked as spam')
  } else {
    // The send row already holds what these say, and unknown events are not errors.
    return 'ignored'
  }

  if (!message) return 'unmatched'
  const write = db.from('newsletter_sends').update(patch).eq('id', message.id)
  const count = COUNTED[type]
  landed(await (count ? stillHolding(write, count, message[count]) : write).select('id'))
  return 'recorded'
}

// A later bounce never overwrites an unsubscribe or complaint: those were the person's own choice.
async function markSubscriber(db, email, { status, last_bounce_at, complained_at, bump }) {
  if (!email) return
  const { data: person, error } = await db
    .from('subscribers')
    .select('id, status, bounce_count')
    .eq('email', email)
    .maybeSingle()
  if (error || !person) return
  if (person.status === 'unsubscribed' || person.status === 'complained') return

  const patch = { status }
  if (last_bounce_at) patch.last_bounce_at = last_bounce_at
  if (complained_at) patch.complained_at = complained_at
  if (bump === 'bounce_count') patch.bounce_count = (person.bounce_count ?? 0) + 1

  const write = db.from('subscribers').update(patch).eq('id', person.id)
  const unmoved = stillHolding(write, 'status', person.status)
  landed(await stillHolding(unmoved, 'bounce_count', person.bounce_count).select('id'))
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    response.status(405).json({ error: 'POST only' })
    return
  }
  response.setHeader('Cache-Control', 'private, no-store')

  if (!SERVICE_KEY) {
    response.status(500).json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not set' })
    return
  }

  const body = await rawBody(request)
  const key = typeof request.query?.key === 'string' ? request.query.key : ''
  const bySecret = Boolean(SHARED_SECRET) && same(key, SHARED_SECRET)
  if (!bySecret && !signed(request.headers, body)) {
    response.status(401).json({ error: 'not authorized' })
    return
  }

  let event = null
  try {
    event = JSON.parse(body)
  } catch {
    response.status(400).json({ error: 'body is not JSON' })
    return
  }

  const db = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
    global: {
      fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(8000) }),
    },
  })

  try {
    const outcome = await apply(db, event)
    response.status(200).json({ ok: true, outcome })
  } catch (cause) {
    console.error('newsletter-events: %s', cause.message)
    // A 500 makes Resend retry, which is right for a brief database fault.
    response.status(500).json({ error: 'the event was not recorded' })
  }
}
