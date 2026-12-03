// Sends notifications for client projects using the studio's mail setup, with the client's name and branding.
// A project can send once it has a row in `notify_projects`. The row holds only a digest of the secret, never the secret.

import { randomUUID } from 'node:crypto'
import { ACCENT } from '../../utils/mail/FrameUtility.js'
import { block, line, notice } from './NoticeService.js'

const PROJECTS = 'notify_projects'
export const RECIPIENTS = 'notify_recipients'
export const DELIVERIES = 'notify_deliveries'

const SUPPRESSION = 'suppression'

/** Order matters: it decides who is reached and whether the message is marked urgent. */
export const SEVERITIES = ['info', 'warning', 'urgent']

const DEFAULT_SEVERITY = 'info'

const SEVERITY_LABELS = {
  info: 'Notice',
  warning: 'Warning',
  urgent: 'Urgent',
}

/** Defaults when a project row sets no limits. The daily limit is counted in the table and is the one that holds. */
export const DEFAULT_BURST = { limit: 12, windowMs: 10 * 60 * 1000 }
export const DEFAULT_DAILY = 120

/** Over-long values are cut, not refused; only the request size is refused. */
export const CAPS = {
  subject: 140,
  label: 40,
  value: 160,
  lines: 16,
  body: 4000,
  url: 500,
  key: 200,
  recipients: 20,
  request: 16 * 1024,
}

/** Pixels. */
const MARK_SIZE = 64

/** Extra rows read so the cap still fills after suppressed addresses are removed. */
const RECIPIENT_ROWS = CAPS.recipients * 4

const KEY_PATTERN = /^[A-Za-z0-9:_.-]{1,200}$/

/** Leaves out the secret digest. */
const PROJECT_COLUMNS =
  'id, slug, name, from_name, from_address, reply_to, accent, mark_url, mark_ground, ' +
  'site_url, link_label, footer_line, burst_limit, daily_limit, active'

const SITE_URL = process.env.SITE_URL || 'https://www.taylorurl.com'

/** Resend only accepts a From on a verified domain, so unverified clients send from the studio's with their name. */
const FROM_ADDRESS = process.env.NOTIFY_FROM_ADDRESS || 'notifications@taylorurl.com'

/**
 * The recipient severity floors this severity reaches. An unknown severity reaches no one, so a bad row
 * mails nothing rather than everything.
 *
 * @param {string} severity
 * @returns {string[]}
 */
export function floorsReached(severity) {
  const at = SEVERITIES.indexOf(severity)
  return at === -1 ? [] : SEVERITIES.slice(0, at + 1)
}

/** The project holding this secret's digest, or null. */
export async function projectByDigest(db, digest) {
  const { data, error } = await db
    .from(PROJECTS)
    .select(PROJECT_COLUMNS)
    .eq('secret_sha256', digest)
    .maybeSingle()
  if (error) throw error
  return data ?? null
}

/** The project with this slug, or null. Only the studio's own callers may use it. */
export async function projectBySlug(db, slug) {
  const { data, error } = await db
    .from(PROJECTS)
    .select(PROJECT_COLUMNS)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  return data ?? null
}

function markUrlOf(value) {
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  const origin = SITE_URL.replace(/\/+$/, '')
  return `${origin}${value.startsWith('/') ? '' : '/'}${value}`
}

function hostOf(value) {
  if (!value) return ''
  try {
    return new URL(value).host.replace(/^www\./i, '')
  } catch {
    return ''
  }
}

/**
 * A project's row as a brand the mail frame can draw. The mark is always 64px, the size the capture script writes.
 *
 * @param {object} project A row from `notify_projects`.
 * @returns {object} A brand `lib/utils/mail/FrameUtility.js` can draw.
 */
export function brandOf(project) {
  const host = hostOf(project.site_url)
  return {
    name: project.name,
    markUrl: markUrlOf(project.mark_url),
    markWidth: MARK_SIZE,
    markHeight: MARK_SIZE,
    // A client mark is a badge rather than a name drawn out, so the name is set
    // beside it. It is also what an image-blocking client is left with.
    wordmark: false,
    annotation: host ? [host] : [],
    ground: project.mark_ground === 'dark' ? 'dark' : 'light',
    accent: project.accent || ACCENT,
    footer: project.footer_line || project.name,
  }
}

/**
 * A display name that is safe in a From header: quoted unless plain, with control characters removed
 * because a quoted line break still ends the header line.
 */
function displayName(name) {
  const held = String(name)
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return /^[A-Za-z0-9 &'+-]+$/.test(held) ? held : `"${held.replace(/["\\]/g, '\\$&')}"`
}

/**
 * The From line and urgency for a project's notification. A project with no address uses the studio's verified domain.
 *
 * @param {object} project
 * @param {string} severity
 * @returns {{from: string, urgent: boolean}}
 */
export function envelopeFor(project, severity) {
  return {
    from: `${displayName(project.from_name)} <${project.from_address || FROM_ADDRESS}>`,
    urgent: severity === 'urgent',
  }
}

/**
 * Who a notification reaches: recipients at or under this severity, minus the suppression list, capped at
 * `CAPS.recipients`, so the service stays a team notifier and never becomes a mailing list.
 *
 * @param {object} db A service-role client.
 * @param {object} project
 * @param {string} severity
 * @returns {Promise<Array<{email: string, name: string|null}>>}
 */
export async function recipientsFor(db, project, severity) {
  const floors = floorsReached(severity)
  if (floors.length === 0) return []

  const { data, error } = await db
    .from(RECIPIENTS)
    .select('email, name, min_severity')
    .eq('project_id', project.id)
    .eq('active', true)
    .in('min_severity', floors)
    .order('created_at', { ascending: true })
    .limit(RECIPIENT_ROWS)
  if (error) throw error

  const wanted = data || []
  if (wanted.length === 0) return []

  const held = await db
    .from(SUPPRESSION)
    .select('email')
    .in(
      'email',
      wanted.map(row => String(row.email))
    )
  if (held.error) throw held.error

  const barred = new Set((held.data || []).map(row => String(row.email).toLowerCase()))
  return wanted
    .filter(row => !barred.has(String(row.email).toLowerCase()))
    .slice(0, CAPS.recipients)
    .map(row => ({ email: String(row.email), name: row.name ?? null }))
}

// Bad rows and rows past the cap are dropped, not refused, so one bad row cannot sink the whole notification.
function readLines(value) {
  if (!Array.isArray(value)) return []
  const rows = []
  for (const entry of value) {
    if (rows.length >= CAPS.lines) break
    if (!Array.isArray(entry) || entry.length < 2) continue
    const [label, said] = entry
    if (typeof label !== 'string' || typeof said !== 'string') continue
    const name = line(label, CAPS.label)
    const held = line(said, CAPS.value)
    if (!name || !held) continue
    rows.push([name, held])
  }
  return rows
}

/**
 * The link the reader is asked to open, or an error. Only https passes, so a link cannot be `javascript:`
 * or a plain-http login page sent in the client's name.
 *
 * @returns {{link: object|null}|{error: string}}
 */
function readLink(value, project) {
  if (value === undefined || value === null) return { link: null }
  if (typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'A link is an object with a url on it.' }
  }

  const url = line(value.url, CAPS.url)
  if (!url) return { error: 'A link needs a url.' }

  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return { error: 'That link is not an address.' }
  }
  if (parsed.protocol !== 'https:') return { error: 'A link has to be https.' }

  const label = line(value.label, CAPS.label) || project.link_label || project.name
  return { link: { label: line(label, CAPS.label), url } }
}

/**
 * Validates a posted body into a notification, or returns the first error. Unknown fields are ignored
 * so callers can send new fields before this code reads them.
 *
 * @param {object} body The posted JSON.
 * @param {object} project The project the credential resolved to.
 * @returns {{notification: object}|{error: string}}
 */
export function readNotification(body, project) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Send a JSON object.' }
  }

  const subject = line(body.subject, CAPS.subject)
  if (!subject) return { error: 'A notification needs a subject.' }

  const severity = body.severity === undefined ? DEFAULT_SEVERITY : body.severity
  if (!SEVERITIES.includes(severity)) {
    return { error: `Severity is one of ${SEVERITIES.join(', ')}.` }
  }

  const lines = readLines(body.lines)
  const written = block(body.body, CAPS.body)
  if (lines.length === 0 && !written) {
    return { error: 'A notification carries lines, a body, or both.' }
  }

  const read = readLink(body.link, project)
  if (read.error) return { error: read.error }

  let key = body.idempotency_key
  if (key === undefined || key === null || key === '') key = randomUUID()
  else if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
    return { error: 'An idempotency key is up to 200 letters, digits, : _ . or -.' }
  }

  return { notification: { subject, severity, lines, body: written, link: read.link, key } }
}

/**
 * One notification, drawn with the project's branding.
 *
 * @param {object} project A row from `notify_projects`.
 * @param {object} notification What `readNotification` returned.
 * @returns {{subject: string, text: string, html: string, replyTo?: string}}
 */
export function clientNotice(project, notification) {
  return notice({
    label: SEVERITY_LABELS[notification.severity] || SEVERITY_LABELS[DEFAULT_SEVERITY],
    subject: notification.subject,
    rows: notification.lines,
    body: notification.body,
    ...(project.reply_to ? { replyTo: project.reply_to } : {}),
    ...(notification.link ? { link: notification.link } : {}),
    brand: brandOf(project),
  })
}
