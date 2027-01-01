// Email endpoint client projects call to notify their people. The ledger row is written before
// sending so retries never send twice; each recipient gets a separate email.

import { createHash } from 'node:crypto'
import { connect } from '../lib/services/db/DBClientService.js'
import { countOf, tableMissing } from '../lib/services/db/RowService.js'
import { methodsOr405, servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import { isScheduler } from '../lib/utils/http/SchedulerUtility.js'
import { sendNotice } from '../lib/services/mail/NoticeService.js'
import {
  CAPS,
  DEFAULT_BURST,
  DEFAULT_DAILY,
  DELIVERIES,
  RECIPIENTS,
  clientNotice,
  envelopeFor,
  projectByDigest,
  projectBySlug,
  readNotification,
  recipientsFor,
} from '../lib/services/mail/NotifyService.js'

// Only hit when a provider accepts the connection and then hangs.
export const config = { maxDuration: 15 }

const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

// Postgres unique violation: another run already holds this idempotency key.
const UNIQUE_VIOLATION = '23505'

// Under the caller's own 8 s timeout, so a slow provider is reported here.
const SEND_TIMEOUT_MS = 6000

const DAY_MS = 24 * 60 * 60 * 1000

// A claim older than this belongs to a run that died, so it can be retaken. Kept well away from
// the callers' 2-minute interval so timing jitter can't flip the result.
const STALE_CLAIM_MS = 45 * 1000

// One message for every auth failure, so callers can't probe which project slugs exist.
// Not `bearerOr401`, whose wording differs and would give that away.
const UNAUTHORIZED = 'That secret does not open this door.'

// Used as both the reply's `reason` and the ledger's `error`, so the two always match.
const NOBODY = 'no recipient takes a notification at this level'

// Per-instance memory, so not a guarantee; the daily limit counted in the table is.
const windows = new Map()

// Per-address limit in front of the secret lookup, so callers without a secret can't run
// unlimited queries or guess secrets quickly. Set far above normal use.
const DOOR = callerWindow({ limit: 600, windowMs: 10 * 60 * 1000 })

// Callers can forge the front of `X-Forwarded-For`; Vercel's own header can't be forged,
// so it is read first.
function knocker(request) {
  const attested = request.headers['x-vercel-forwarded-for']
  if (typeof attested === 'string' && attested.trim()) return attested.split(',')[0].trim()
  return callerAddress(request)
}

function burstFor(project) {
  const limit = project.burst_limit ?? DEFAULT_BURST.limit
  const held = windows.get(project.slug)
  if (held && held.limit === limit) return held.window
  const window = callerWindow({ limit, windowMs: DEFAULT_BURST.windowMs })
  windows.set(project.slug, { limit, window })
  return window
}

// Returns null when the body is not valid JSON.
function readBody(request) {
  const body = request.body
  if (body === undefined || body === null || body === '') return {}
  if (typeof body !== 'string') return body
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

// The body is usually already parsed, so the stated length is what can be capped.
function rawSize(request) {
  const stated = Number(request.headers['content-length'])
  if (Number.isFinite(stated) && stated > 0) return stated
  const body = request.body
  if (typeof body === 'string') return Buffer.byteLength(body)
  if (body && typeof body === 'object') return Buffer.byteLength(JSON.stringify(body))
  return 0
}

/**
 * Claims the ledger row before sending; the unique key refuses a second claim, and failed or stale
 * claims are retaken in one statement. Returns the same id to every retry.
 * @returns {Promise<{id: string|null, claimed: boolean}>} `claimed` is false if sent or in flight.
 */
async function claim(db, project, notification, recipients) {
  const row = {
    project_id: project.id,
    idempotency_key: notification.key,
    severity: notification.severity,
    subject: notification.subject,
    recipients,
  }

  const written = await db.from(DELIVERIES).insert(row).select('id').maybeSingle()
  if (!written.error) return { id: written.data?.id ?? null, claimed: true }
  if (written.error.code !== UNIQUE_VIOLATION) throw written.error

  const stale = new Date(Date.now() - STALE_CLAIM_MS).toISOString()
  const retaken = await db
    .from(DELIVERIES)
    .update({ ...row, claimed_at: new Date().toISOString(), failed_at: null, error: null })
    .eq('project_id', project.id)
    .eq('idempotency_key', notification.key)
    .is('sent_at', null)
    .or(`failed_at.not.is.null,claimed_at.lt.${stale}`)
    .select('id')
  if (retaken.error) throw retaken.error
  if (retaken.data?.[0]) return { id: retaken.data[0].id, claimed: true }

  const held = await db
    .from(DELIVERIES)
    .select('id')
    .eq('project_id', project.id)
    .eq('idempotency_key', notification.key)
    .maybeSingle()
  if (held.error) throw held.error
  return { id: held.data?.id ?? null, claimed: false }
}

// `allSettled` so one refused address doesn't fail the rest of the list.
async function fanOut(project, notification, recipients) {
  const message = clientNotice(project, notification)
  const envelope = envelopeFor(project, notification.severity)

  const results = await Promise.allSettled(
    recipients.map(recipient =>
      sendNotice(message, RESEND_API_KEY, {
        ...envelope,
        to: [recipient.email],
        timeoutMs: SEND_TIMEOUT_MS,
        // A send that timed out may have gone, and the caller tries the same key again.
        idempotency: createHash('sha256')
          .update(JSON.stringify([project.id, notification.key, recipient.email]))
          .digest('hex'),
      })
    )
  )

  const providerIds = []
  const faults = []
  for (const result of results) {
    if (result.status === 'fulfilled') {
      if (result.value) providerIds.push(result.value)
      continue
    }
    faults.push(describe(result.reason))
  }

  return { delivered: results.length - faults.length, providerIds, faults }
}

function describe(cause) {
  if (cause && cause.name === 'AbortError') return 'the provider timed out'
  if (cause && cause.message) return String(cause.message)
  return 'the provider was unreachable'
}

function sentToday(db, project) {
  const since = new Date(Date.now() - DAY_MS).toISOString()
  return countOf(
    db
      .from(DELIVERIES)
      .select('id', { count: 'exact', head: true })
      .eq('project_id', project.id)
      .gte('created_at', since)
  )
}

/**
 * Sends one notification: checks the daily limit, claims the ledger row, and sends to each person.
 * Returns the answer instead of writing to a response.
 * @param {object} db A service-role Supabase client.
 * @param {object} project The row the credential resolved to.
 * @param {object} notification What `readNotification` returned.
 * @returns {Promise<{status: number, body: object, retryAfter?: number}>}
 */
export async function deliver(db, project, notification) {
  const daily = project.daily_limit ?? DEFAULT_DAILY
  const today = await sentToday(db, project)
  if (today >= daily) {
    return {
      status: 429,
      retryAfter: 86400,
      body: { error: 'That project has sent as much as it may in a day.' },
    }
  }

  const recipients = await recipientsFor(db, project, notification.severity)
  const { id, claimed } = await claim(db, project, notification, recipients.length)
  if (!claimed) {
    return {
      status: 200,
      body: { id, project: project.slug, delivered: 0, duplicate: true },
    }
  }

  const answer = {
    id,
    project: project.slug,
    severity: notification.severity,
    recipients: recipients.length,
    delivered: 0,
    failed: 0,
    duplicate: false,
  }

  // Marked failed, not sent, so the key can be retried: a sent row would answer `duplicate`
  // forever. The recipient list is read fresh each time, so a later retry can reach someone.
  if (recipients.length === 0) {
    await db
      .from(DELIVERIES)
      .update({ failed_at: new Date().toISOString(), error: NOBODY })
      .eq('id', id)
    return { status: 200, body: { ...answer, reason: NOBODY } }
  }

  const { delivered, providerIds, faults } = await fanOut(project, notification, recipients)

  if (delivered === 0) {
    // Marked failed rather than deleted, so `claim` can retake the same key.
    await db
      .from(DELIVERIES)
      .update({ failed_at: new Date().toISOString(), error: faults.join('; ').slice(0, 1000) })
      .eq('id', id)
    console.error('notify: %s reached nobody: %s', project.slug, faults.join('; '))
    return { status: 502, body: { error: 'The notification could not be delivered.' } }
  }

  await db
    .from(DELIVERIES)
    .update({
      sent_at: new Date().toISOString(),
      delivered,
      provider_ids: providerIds,
      failed_at: null,
      error: faults.length ? faults.join('; ').slice(0, 1000) : null,
    })
    .eq('id', id)

  if (faults.length) {
    console.error(
      'notify: %s reached %d of %d: %s',
      project.slug,
      delivered,
      recipients.length,
      faults.join('; ')
    )
  }

  return { status: 200, body: { ...answer, delivered, failed: faults.length } }
}

/**
 * Finds the project by the hash of its secret, so a caller can only send as its own project.
 * `X-Notify-Project` must match; only the studio's scheduler may pick any project by slug.
 * @param {object} db A service-role Supabase client.
 * @param {string} authorization The caller's `Bearer` header.
 * @param {string} named What `X-Notify-Project` said.
 * @returns {Promise<{project: object}|{status: number, error: string}>}
 */
export async function resolve(db, authorization, named) {
  const token = String(authorization || '')
    .slice('Bearer '.length)
    .trim()
  if (!token) return { status: 401, error: UNAUTHORIZED }

  const digest = createHash('sha256').update(token).digest('hex')
  let project = await projectByDigest(db, digest)
  if (!project && isScheduler(authorization) && named) project = await projectBySlug(db, named)

  if (!project) return { status: 401, error: UNAUTHORIZED }
  if (!named || named !== project.slug) return { status: 401, error: UNAUTHORIZED }
  return { project }
}

// Lets a deployment test its secret without sending mail. Counts only, never addresses.
async function record(db, project) {
  const [recipients, sent] = await Promise.all([
    countOf(
      db
        .from(RECIPIENTS)
        .select('id', { count: 'exact', head: true })
        .eq('project_id', project.id)
        .eq('active', true)
    ),
    sentToday(db, project),
  ])

  return {
    project: project.slug,
    name: project.name,
    active: project.active,
    from: `${project.from_name} <${project.from_address}>`,
    accent: project.accent,
    recipients,
    // Counts every post, delivered or not, since that is what the daily limit measures.
    sent_24h: sent,
    burst_limit: project.burst_limit ?? DEFAULT_BURST.limit,
    daily_limit: project.daily_limit ?? DEFAULT_DAILY,
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  // Set first so error answers aren't cached either.
  response.setHeader('Cache-Control', 'private, no-store')

  if (!methodsOr405(request, response, ['GET', 'POST'])) return

  if (rawSize(request) > CAPS.request) {
    response.status(413).json({ error: 'That notification is too large.' })
    return
  }

  // Checked before the secret so callers without one can't force a lookup per request.
  if (!DOOR.allows(knocker(request))) {
    response.setHeader('Retry-After', '600')
    response.status(429).json({ error: 'That is more than this door takes in ten minutes.' })
    return
  }

  const authorization = request.headers.authorization || ''
  if (!authorization.startsWith('Bearer ')) {
    response.status(401).json({ error: UNAUTHORIZED })
    return
  }

  const clients = connect()
  if (!clients || !RESEND_API_KEY) {
    console.error('notify: the deployment holds no database keys or no RESEND_API_KEY')
    response.status(503).json({ error: 'Notifications are not available right now.' })
    return
  }
  const { db } = clients

  const named = String(request.headers['x-notify-project'] || '').trim()

  let project = null
  try {
    const asking = await resolve(db, authorization, named)
    if (asking.status) {
      response.status(asking.status).json({ error: asking.error })
      return
    }
    project = asking.project
    if (request.method === 'GET') {
      response.status(200).json(await record(db, project))
      return
    }

    if (!project.active) {
      response.status(403).json({ error: 'That project is not sending right now.' })
      return
    }

    const body = readBody(request)
    if (body === null) {
      response.status(400).json({ error: 'That body is not JSON.' })
      return
    }

    const read = readNotification(body, project)
    if (read.error) {
      response.status(400).json({ error: read.error })
      return
    }

    if (!burstFor(project).allows(project.slug)) {
      response.setHeader('Retry-After', '600')
      response
        .status(429)
        .json({ error: 'That project has sent as much as it may in ten minutes.' })
      return
    }

    const answer = await deliver(db, project, read.notification)
    if (answer.retryAfter) response.setHeader('Retry-After', String(answer.retryAfter))
    response.status(answer.status).json(answer.body)
  } catch (cause) {
    if (tableMissing(cause)) {
      console.error('notify: the notify tables are not in the schema yet')
      response.status(503).json({ error: 'Notifications are not set up on this deployment yet.' })
      return
    }
    console.error('notify: %s: %s', project ? project.slug : 'unresolved', cause.message)
    response.status(502).json({ error: 'The notification could not be delivered.' })
  }
}
