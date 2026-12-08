// Reads the outreach inboxes for replies and hard bounces and files them; a stored Message-ID
// stops repeats. Opt-outs are read from every reply first, since the letter invites them.

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { ImapFlow } from 'imapflow'
import { runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'
import { wait } from '../../lib/utils/time/WaitUtility.js'
import { field } from '../../lib/utils/db/FieldUtility.js'
import { readAutoReply, readOptOut } from '../../lib/utils/outreach/sending/ReplyUtility.js'
import { SOURCES, SPINE, keepLead } from '../../lib/services/leads/LeadSpineService.js'
import { sendNotice, notice } from '../../lib/services/mail/NoticeService.js'
import { loginKeyOf, ownLogins } from '../../lib/utils/outreach/sending/SenderUtility.js'

const IMAP_HOST = process.env.OUTREACH_IMAP_HOST || 'imap.gmail.com'
const IMAP_PORT = Number(process.env.OUTREACH_IMAP_PORT || 993)
const MAILBOX = process.env.OUTREACH_IMAP_MAILBOX || 'INBOX'
const USER = process.env.OUTREACH_SMTP_USER || ''
const PASSWORD = process.env.OUTREACH_SMTP_PASSWORD || ''

// The IMAP mailbox is never opened by a person, so replies are forwarded through Resend.
const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

/** Lookback window, well past the gap between runs. */
const LOOKBACK_DAYS = 7
const MAX_MESSAGES = 100
const BODY_LIMIT = 20_000
/** Far above BODY_LIMIT: a reply's few lines can sit above a large quoted HTML copy. */
const HTML_LIMIT = 400_000
const PHRASE_LIMIT = 200
/**
 * Notices per run. Hitting the cap stops recording too, since a recorded message is never read again; the next run picks up the rest.
 */
const FORWARD_LIMIT = 25
const FORWARD_BODY_LIMIT = 4000
/** The mail provider returns 429 above ten requests a second. */
const NOTICE_GAP_MS = 150

let lastNotice = 0

export const config = { maxDuration: 120 }

const DAEMON = /^(mailer-daemon|postmaster|no-?reply)@/i

// A message with no matching prospect is forwarded only if it looks typed by a person; this filters
// the Workspace account's own admin mail (DMARC, billing, Search Console).
const MACHINE_SENDER =
  /(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounce|dmarc|abuse|notification|automated|billing)/i
// RFC 3834 and related headers set by mailing lists, auto-responders and bulk senders.
const AUTOMATED_HEADER =
  /^(auto-submitted:\s*auto|precedence:\s*(bulk|list|junk|auto_reply)|list-id:|list-unsubscribe:|x-auto-response-suppress:|feedback-id:|x-autoreply:|x-autorespond:)/im
const FINAL_RECIPIENT = /^final-recipient:\s*rfc822;\s*<?([^\s>]+)>?/im
const ORIGINAL_RECIPIENT = /^original-recipient:\s*rfc822;\s*<?([^\s>]+)>?/im
const FAILED_RECIPIENTS = /^x-failed-recipients:\s*<?([^\s,>]+)>?/im
const DELIVERY_STATUS = /^status:\s*([245])\.\d+\.\d+/im
const DIAGNOSTIC_CODE = /^diagnostic-code:\s*smtp;\s*([245])\d\d/im
const ORIGINAL_MESSAGE_ID = /^x-original-message-id:\s*(<[^\s>]+>)/im
// Gmail refusing to carry the letter itself: 69585 is its outbound spam filter, 22839 the daily send limit.
// Neither names a Remote-MTA, since the letter never left.
const GOOGLE_REFUSAL = /support\.google\.com\/mail\/answer\/(69585|22839)/i
const REPORTED_BY_GOOGLE = /^reporting-mta:\s*dns;\s*googlemail\.com/im
const REMOTE_MTA = /^remote-mta:/im

const addressOf = value =>
  String(value ?? '')
    .trim()
    .toLowerCase()

async function download(client, uid, part, limit) {
  try {
    const { content } = await client.download(uid, part, { uid: true })
    if (!content) return ''
    let text = ''
    for await (const chunk of content) {
      text += chunk.toString('utf8')
      if (text.length >= limit) {
        content.destroy?.()
        break
      }
    }
    return text.slice(0, limit)
  } catch {
    return ''
  }
}

function partOfType(node, type) {
  if (!node) return null
  if (String(node.type ?? '').toLowerCase() === type) return node.part || '1'
  for (const child of node.childNodes ?? []) {
    const found = partOfType(child, type)
    if (found) return found
  }
  return null
}

const HTML_COMMENT = /<!--[\s\S]*?-->/g
const HTML_UNREAD = /<(head|style|script|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi
/** Invisible characters mail clients insert. */
const INVISIBLE = /\ufeff|\u200b|\u200c|\u200d|\u00ad/g
const LINE_TAGS = new Set([
  'p',
  'div',
  'tr',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'table',
  'pre',
  'ul',
  'ol',
  'hr',
])
const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const point =
        code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
      return Number.isFinite(point) && point > 0 && point < 0x110000
        ? String.fromCodePoint(point)
        : whole
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? whole
  })
}

/**
 * Converts HTML to text, marking blockquoted copy with '>' like plain-text clients so the opt-out reader skips quoted text.
 *
 * @param {string} html
 * @returns {string}
 */
export function textOfHtml(html) {
  const source = String(html ?? '')
    .replace(HTML_COMMENT, '')
    .replace(HTML_UNREAD, '')
  const lines = []
  let line = ''
  let depth = 0
  const flush = () => {
    const words = decodeEntities(line).replace(INVISIBLE, '').replace(/\s+/g, ' ').trim()
    lines.push(depth ? `${'> '.repeat(depth)}${words}`.trimEnd() : words)
    line = ''
  }

  for (const token of source.split(/(<[^>]*>)/)) {
    if (!token) continue
    if (token[0] !== '<') {
      line += token
      continue
    }
    const name = /^<\/?\s*([a-z0-9]+)/i.exec(token)?.[1]?.toLowerCase()
    if (!name) continue
    if (name === 'blockquote') {
      flush()
      depth = Math.max(0, depth + (token[1] === '/' ? -1 : 1))
      continue
    }
    if (name === 'br' || LINE_TAGS.has(name)) flush()
    else if (name === 'td' || name === 'th') line += ' '
  }
  flush()

  const kept = []
  for (const entry of lines) {
    const blank = /^[>\s]*$/.test(entry)
    if (blank && (!kept.length || /^[>\s]*$/.test(kept[kept.length - 1]))) continue
    kept.push(entry)
  }
  while (kept.length && /^[>\s]*$/.test(kept[kept.length - 1])) kept.pop()
  return kept.join('\n')
}

/**
 * The text a person wrote: the plain part, else the HTML part converted to text, else ''. Never the raw message.
 *
 * @param {object|null} structure The message's body structure as the mailbox described it.
 * @param {(part: string, limit: number) => Promise<string>} fetchPart Reads one part, decoded.
 * @returns {Promise<string>}
 */
export async function readableBody(structure, fetchPart) {
  const plain = partOfType(structure, 'text/plain')
  if (plain) {
    const text = await fetchPart(plain, BODY_LIMIT)
    if (text.trim()) return text
  }
  const html = partOfType(structure, 'text/html')
  if (!html) return ''
  return textOfHtml(await fetchPart(html, HTML_LIMIT)).slice(0, BODY_LIMIT)
}

/**
 * Whether a message reads as written by a person: sender address, automation headers and an auto-reply body are all checked.
 * Unclear cases are carried, since dropping a customer costs more than reading a robot.
 *
 * @param {object} message One message as the mailbox handed it over.
 * @returns {boolean}
 */
function writtenByAPerson(message) {
  const from = addressOf(message.envelope?.from?.[0]?.address)
  if (!from) return false
  if (MACHINE_SENDER.test(from.split('@')[0])) return false
  if (AUTOMATED_HEADER.test(message.headerText || '')) return false
  return !readAutoReply(message.envelope?.subject, message.body).auto
}

function looksLikeBounce(message) {
  const from = addressOf(message.envelope?.from?.[0]?.address)
  if (DAEMON.test(from)) return true
  return /multipart\/report/i.test(message.headerText)
}

/** The address a bounce is about and whether it is permanent. Unclear reports count as not permanent, so a working address is never suppressed. */
function bounceDetail(report, headerText) {
  const text = `${report}\n${headerText}`
  const recipient =
    FINAL_RECIPIENT.exec(text)?.[1] ??
    ORIGINAL_RECIPIENT.exec(text)?.[1] ??
    FAILED_RECIPIENTS.exec(headerText)?.[1] ??
    null
  const severity = DELIVERY_STATUS.exec(text)?.[1] ?? DIAGNOSTIC_CODE.exec(text)?.[1] ?? null
  return { recipient: recipient ? addressOf(recipient) : null, permanent: severity === '5' }
}

/**
 * Whether Gmail refused the letter on its way out. That says nothing about the recipient, so the business is not suppressed;
 * the failure counts against the sending address instead (SenderUtility.js).
 */
export function refusedAtSource(report) {
  const text = String(report ?? '')
  return GOOGLE_REFUSAL.test(text) && REPORTED_BY_GOOGLE.test(text) && !REMOTE_MTA.test(text)
}

/** Marks the refused letter failed and clears a preview's sending so it is offered again. Found by the quoted Message-ID, else the latest letter. */
async function takeBack(db, prospect, report, reason) {
  const original = ORIGINAL_MESSAGE_ID.exec(String(report ?? ''))?.[1] ?? null
  let query = db
    .from('outreach_messages')
    .select('id')
    .eq('prospect_id', prospect.id)
    .eq('direction', 'outbound')
    .eq('status', 'sent')
  query = original
    ? query.eq('provider_id', original)
    : query.order('sent_at', { ascending: false })
  const { data, error } = await query.limit(1)
  if (error) throw new Error(error.message)
  const letter = data?.[0]
  if (!letter) return
  const failed = await db
    .from('outreach_messages')
    .update({ status: 'failed', error: reason.slice(0, 500) })
    .eq('id', letter.id)
  if (failed.error) throw new Error(failed.error.message)
  const reset = await db
    .from('preview_sites')
    .update({ message_id: null, sent_at: null, follow_up_due_at: null, expires_at: null })
    .eq('message_id', letter.id)
  if (reset.error) throw new Error(reset.error.message)
}

/** Room for the server's own words on the run row, which has a page for the whole message. */
const SAID_LIMIT = 300

/**
 * What the mail server itself said, as imapflow kept it.
 *
 * imapflow answers every NO and BAD with a bare `Error('Command failed')` and holds the server's
 * words on `responseText`, `response` and `serverResponseCode` instead, so the message is the one
 * part of the error that says nothing. `response` is a string on a refused login and the parsed
 * reply elsewhere, so only a string is read from it.
 */
function saidBy(cause) {
  const code = cause?.serverResponseCode ? `[${cause.serverResponseCode}] ` : ''
  const words = [cause?.responseText, cause?.response, cause?.message].find(
    text => typeof text === 'string' && text.trim()
  )
  return `${code}${String(words ?? 'the server gave no reason').trim()}`.slice(0, SAID_LIMIT)
}

/**
 * One mailbox this job could not read, carrying what the server said.
 *
 * It is its own kind for the reason `SenderShut` is in send.js: the error imapflow throws names
 * neither the mailbox nor the reason, so `Command failed` was all that reached
 * `outreach_runs.error` and nothing downstream could tell a refused login from a dropped
 * connection. A refused login is called out, because it is the one failure here that waits on a
 * person rather than on the next run.
 */
export class InboxUnread extends Error {
  constructor(user, cause, key = 'OUTREACH_SMTP_PASSWORD') {
    const said = saidBy(cause)
    super(
      cause?.authenticationFailed
        ? `the ${user} inbox refused the IMAP login: ${said}. Issue a new Google app password for it and set ${key} to it.`
        : `the ${user} inbox could not be read: ${said}`
    )
    this.name = 'InboxUnread'
    this.user = user
    this.said = said
    this.loginRefused = cause?.authenticationFailed === true
  }
}

/**
 * Reads the studio inbox and each sending mailbox. One that cannot be read is skipped so the others
 * are still filed, and goes on `unread`, which fails the run once the rest is filed.
 *
 * @param {InboxUnread[]} [unread] Collects each inbox this pass could not read.
 */
async function readMailboxes(unread = []) {
  const messages = []
  try {
    messages.push(...(await readMailbox({ user: USER, pass: PASSWORD })))
  } catch (cause) {
    const failure = cause instanceof InboxUnread ? cause : new InboxUnread(USER, cause)
    console.error('outreach watch: %s', failure.message)
    unread.push(failure)
  }
  for (const login of ownLogins()) {
    try {
      messages.push(...(await readMailbox(login, loginKeyOf(login.user))))
    } catch (cause) {
      const failure =
        cause instanceof InboxUnread
          ? cause
          : new InboxUnread(login.user, cause, loginKeyOf(login.user))
      console.error('outreach watch: %s', failure.message)
      unread.push(failure)
    }
  }
  return messages
}

/**
 * The run's error when an inbox could not be read, else null. An opt-out a business sent to that
 * inbox is not filed while it stays unread, so the business could be written to again; the run
 * fails on every pass until it reads, which is what the failure notice and Job Watch see.
 *
 * @param {InboxUnread[]} unread
 * @returns {string|null}
 */
export function unreadError(unread) {
  if (!unread.length) return null
  const said = unread.map(failure => failure.message).join('; ')
  return `${unread.length} inbox${unread.length === 1 ? '' : 'es'} could not be read, so opt-outs sent there are not filed: ${said}`
}

async function readMailbox(auth, key) {
  const client = new ImapFlow({
    host: IMAP_HOST,
    port: IMAP_PORT,
    secure: true,
    auth,
    logger: false,
    emitLogs: false,
  })

  try {
    return await readOpenMailbox(client)
  } catch (cause) {
    // Nothing else holds this client, and a connection refused at the login was never logged out of.
    client.close?.()
    throw new InboxUnread(auth.user, cause, key)
  }
}

async function readOpenMailbox(client) {
  await client.connect()
  const lock = await client.getMailboxLock(MAILBOX)
  try {
    const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000)
    const uids = await client.search({ since }, { uid: true })
    if (!uids || !uids.length) return []

    const wanted = uids.slice(-MAX_MESSAGES)
    const messages = []
    for await (const message of client.fetch(
      wanted.join(','),
      { uid: true, envelope: true, bodyStructure: true, headers: true },
      { uid: true }
    )) {
      messages.push({
        uid: message.uid,
        envelope: message.envelope,
        bodyStructure: message.bodyStructure,
        headerText: message.headers ? message.headers.toString('utf8') : '',
      })
    }

    // A bounce without a delivery-status part is read whole, since the report can sit anywhere in it.
    for (const message of messages) {
      message.bounce = looksLikeBounce(message)
      if (message.bounce) {
        const part = partOfType(message.bodyStructure, 'message/delivery-status') ?? null
        message.body = await download(client, message.uid, part, BODY_LIMIT)
        continue
      }
      message.body = await readableBody(message.bodyStructure, (part, limit) =>
        download(client, message.uid, part, limit)
      )
    }

    return messages
  } finally {
    lock.release()
    await client.logout().catch(() => {})
  }
}

async function alreadyRecorded(db, ids) {
  if (!ids.length) return new Set()
  const { data, error } = await db
    .from('outreach_messages')
    .select('provider_id')
    .eq('direction', 'inbound')
    .in('provider_id', ids)
  if (error) throw new Error(error.message)
  return new Set(data.map(row => row.provider_id))
}

async function prospectsFor(db, emails) {
  if (!emails.length) return new Map()
  const { data, error } = await db
    .from('outreach_prospects')
    .select('id, email, name, website, stage, replied_at')
    .in('email', emails)
  if (error) throw new Error(error.message)
  return new Map(data.map(row => [addressOf(row.email), row]))
}

/** Characters of a reply kept on the lead. */
const REPLY_EXCERPT = 400

/**
 * Makes a lead from a prospect's own reply. Callers exclude auto-replies and opt-outs: an opt-out must never become a lead.
 * Failures are logged, not thrown, since the reply is already filed.
 */
async function carryReply(db, prospect, message, now) {
  const lead = await keepLead(
    {
      source: SOURCES.outreachReply,
      ref: prospect.id,
      email: prospect.email,
      business: prospect.name,
      website: prospect.website,
      note: field(String(message.body ?? '').replace(/\s+/g, ' '), REPLY_EXCERPT),
    },
    db
  )
  if (!lead) return

  // A reply reopens a dismissed lead, even a second reply, so it is not hidden from the console.
  const { error: kept } = await db
    .from(SPINE)
    .update({ dismissed_at: null, dismissed_reason: null, updated_at: now })
    .eq('id', lead.id)
    .not('dismissed_at', 'is', null)
  if (kept) console.error('watch: the reply did not reopen the lead: %s', kept.message)

  const { error } = await db
    .from(SPINE)
    .update({ replied_at: now, contacted_at: now, updated_at: now })
    .eq('id', lead.id)
    .is('replied_at', null)
  if (error) console.error('watch: the reply was not carried to the lead: %s', error.message)
}

/** Recent messages checked per run for clicks and enquiries. */
const CLICK_BATCH = 200

/**
 * The first and last row seen under each message token, and how many there were.
 *
 * @param {Array<{utm_content: string, created_at: string}>} rows
 * @returns {Map<string, {first: string, last: string, count: number}>}
 */
function seenByToken(rows) {
  const seen = new Map()
  for (const row of rows) {
    const held = seen.get(row.utm_content)
    if (!held) {
      seen.set(row.utm_content, { first: row.created_at, last: row.created_at, count: 1 })
      continue
    }
    held.count += 1
    if (row.created_at < held.first) held.first = row.created_at
    if (row.created_at > held.last) held.last = row.created_at
  }
  return seen
}

/**
 * Marks clicks by matching each message's track_token to `utm_content` on site arrivals in `analytics_events`.
 * Keeps the first click; the count is arrivals seen.
 */
async function reconcileClicks(db) {
  const { data: messages, error } = await db
    .from('outreach_messages')
    .select('id, track_token, clicked_at')
    .eq('direction', 'outbound')
    .not('track_token', 'is', null)
    .not('sent_at', 'is', null)
    .order('sent_at', { ascending: false })
    .limit(CLICK_BATCH)
  if (error) throw new Error(error.message)
  if (!messages.length) return 0

  const tokens = messages.map(row => row.track_token)
  const arrivals = await db
    .from('analytics_events')
    .select('utm_content, created_at')
    .eq('utm_source', 'outreach')
    .in('utm_content', tokens)
  // The analytics tables belong to the collector and may not exist; that means no click data, not a failure.
  if (arrivals.error) return 0

  const seen = seenByToken(arrivals.data)

  let moved = 0
  for (const message of messages) {
    const found = seen.get(message.track_token)
    if (!found) continue
    const written = await db
      .from('outreach_messages')
      .update({
        clicked_at: message.clicked_at ?? found.first,
        last_click_at: found.last,
        click_count: found.count,
      })
      .eq('id', message.id)
    if (written.error) throw new Error(written.error.message)
    if (!message.clicked_at) moved += 1
  }
  return moved
}

/** Marks enquiries by matching track_token to `utm_content` in `enquiry_attribution`. Keeps the first; the count is enquiries seen. */
async function reconcileEnquiries(db) {
  const { data: messages, error } = await db
    .from('outreach_messages')
    .select('id, track_token, enquired_at')
    .eq('direction', 'outbound')
    .not('track_token', 'is', null)
    .not('sent_at', 'is', null)
    .order('sent_at', { ascending: false })
    .limit(CLICK_BATCH)
  if (error) throw new Error(error.message)
  if (!messages.length) return 0

  const tokens = messages.map(row => row.track_token)
  const written = await db
    .from('enquiry_attribution')
    .select('utm_content, created_at')
    .eq('utm_source', 'outreach')
    .in('utm_content', tokens)
  // A missing table means no enquiry data, not a failed run.
  if (written.error) return 0

  const seen = seenByToken(written.data)

  let moved = 0
  for (const message of messages) {
    const found = seen.get(message.track_token)
    if (!found) continue
    const update = await db
      .from('outreach_messages')
      .update({
        enquired_at: message.enquired_at ?? found.first,
        last_enquiry_at: found.last,
        enquiry_count: found.count,
      })
      .eq('id', message.id)
    if (update.error) throw new Error(update.error.message)
    if (!message.enquired_at) moved += 1
  }
  return moved
}

/** Runs on every pass, even with an empty mailbox, so clicks on a quiet day are not missed. */
async function reconcileReach(db, counts) {
  const clicks = await reconcileClicks(db)
  const enquiries = await reconcileEnquiries(db)
  counts.changed += clicks + enquiries
  return { clicks, enquiries }
}

/**
 * The notice for one mailbox message, with the sender on Reply-To so answers reach the business.
 * Exported so the mail console previews it from this code.
 *
 * @param {object} message The address, subject and body as the mailbox held them.
 * @param {object|null} prospect The row the address matched, where one did.
 * @returns {{subject: string, text: string, html: string, replyTo: string}}
 */
export function replyNotice({ from, subject, body }, prospect) {
  const rows = [
    ['From', from],
    ['Business', prospect?.name || 'Not matched to a prospect'],
    ['Site', prospect?.website || 'Not given'],
    ['Standing', prospect?.stage || 'Not on the list'],
    ['Subject', subject || 'No subject'],
  ]
  return notice({
    label: prospect?.name ? 'Outreach reply' : 'Outreach mailbox',
    subject: prospect?.name
      ? `Outreach reply from ${prospect.name}`
      : `Outreach mailbox: message from ${from}`,
    rows,
    body: field(body, FORWARD_BODY_LIMIT),
    replyTo: from,
  })
}

/**
 * Sends one notice. Errors are logged, not thrown, so a mail outage does not stop the run.
 *
 * @param {object} message The address, subject and body as the mailbox held them.
 * @param {object|null} prospect The row the address matched, where one did.
 * @returns {Promise<boolean>} Whether a notice was handed over.
 */
async function forward(message, prospect) {
  // No key in previews and the case suite.
  if (!RESEND_API_KEY) return false

  const notice = replyNotice(message, prospect)
  const { from } = message

  const gap = NOTICE_GAP_MS - (Date.now() - lastNotice)
  if (gap > 0) await wait(gap)
  lastNotice = Date.now()

  try {
    await sendNotice(notice, RESEND_API_KEY)
    return true
  } catch (cause) {
    console.error('outreach watch: forwarding %s: %s', from, cause.message)
    return false
  }
}

/**
 *
 * @param {object} run
 * @param {object} run.db A service-role client.
 * @param {{examined: number, changed: number}} run.counts Raised as it goes.
 * @param {(unread: InboxUnread[]) => Promise<object[]>} [run.read] Where the messages come from;
 *   it adds each inbox it could not read to `unread`, which fails the run once the rest is filed.
 */
export async function work({ db, counts, read = readMailboxes }) {
  if (!USER || !PASSWORD) {
    return { error: 'OUTREACH_SMTP_USER or OUTREACH_SMTP_PASSWORD is not set' }
  }

  const unread = []
  const messages = await read(unread)
  const blind = unreadError(unread)
  const unfiled = blind ? { error: blind, unread: unread.map(failure => failure.user) } : {}
  if (!messages.length) return { read: 0, ...(await reconcileReach(db, counts)), ...unfiled }

  const recorded = await alreadyRecorded(
    db,
    messages.map(message => message.envelope?.messageId).filter(Boolean)
  )
  const fresh = messages.filter(message => !recorded.has(message.envelope?.messageId))

  const wanted = new Set()
  for (const message of fresh) {
    if (message.bounce) {
      const { recipient } = bounceDetail(message.body, message.headerText)
      if (recipient) wanted.add(recipient)
    } else {
      const from = addressOf(message.envelope?.from?.[0]?.address)
      if (from) wanted.add(from)
    }
  }
  const prospects = await prospectsFor(db, [...wanted])

  const tally = {
    replies: 0,
    automatic: 0,
    optOuts: 0,
    bounces: 0,
    refused: 0,
    ignored: 0,
    soft: 0,
    forwarded: 0,
    deferred: 0,
  }
  const now = new Date().toISOString()

  for (const message of fresh) {
    counts.examined += 1
    const providerId = field(message.envelope?.messageId, 500)
    const subject = field(message.envelope?.subject, 500)
    const to = addressOf(message.envelope?.to?.[0]?.address) || USER.toLowerCase()
    const arrived = message.envelope?.date ? new Date(message.envelope.date).toISOString() : now

    if (message.bounce) {
      const { recipient, permanent } = bounceDetail(message.body, message.headerText)
      const prospect = recipient ? prospects.get(recipient) : null
      if (!prospect) {
        tally.ignored += 1
        continue
      }
      if (!permanent) {
        tally.soft += 1
        continue
      }

      if (refusedAtSource(message.body)) {
        await takeBack(db, prospect, message.body, 'Gmail refused it before delivery')
        // Written last so a failure above leaves the message unrecorded and retried.
        const filed = await db.from('outreach_messages').insert({
          prospect_id: prospect.id,
          direction: 'inbound',
          subject,
          body_text: field(message.body, BODY_LIMIT),
          from_address: addressOf(message.envelope?.from?.[0]?.address),
          to_address: to,
          status: 'failed',
          provider_id: providerId,
          sent_at: arrived,
        })
        if (filed.error) throw new Error(filed.error.message)
        counts.changed += 1
        tally.refused += 1
        continue
      }

      const stage = await db
        .from('outreach_prospects')
        .update({ stage: 'bounced', bounced_at: now })
        .eq('id', prospect.id)
      if (stage.error) throw new Error(stage.error.message)

      // Shared suppression table also checked by the mailing list.
      const held = await db
        .from('suppression')
        .upsert(
          { email: recipient, reason: 'bounced', note: 'outreach hard bounce' },
          { onConflict: 'email', ignoreDuplicates: true }
        )
      if (held.error) throw new Error(held.error.message)

      // Suppression already stops sends; this keeps the list from showing the address as live.
      const listed = await db
        .from('subscribers')
        .update({ status: 'bounced', last_bounce_at: now })
        .eq('email', recipient)
        .not('status', 'in', '("unsubscribed","complained")')
      if (listed.error) throw new Error(listed.error.message)

      // Written last: a later run skips messages with this row, so a failure above must leave it unwritten.
      const recorded = await db.from('outreach_messages').insert({
        prospect_id: prospect.id,
        direction: 'inbound',
        subject,
        body_text: field(message.body, BODY_LIMIT),
        from_address: addressOf(message.envelope?.from?.[0]?.address),
        to_address: to,
        status: 'bounced',
        provider_id: providerId,
        sent_at: arrived,
      })
      if (recorded.error) throw new Error(recorded.error.message)

      counts.changed += 1
      tally.bounces += 1
      continue
    }

    const from = addressOf(message.envelope?.from?.[0]?.address)
    const prospect = prospects.get(from)
    if (!prospect) {
      // No prospect, which includes a business replying from another address; forward only if a person wrote it.
      if (tally.forwarded < FORWARD_LIMIT && writtenByAPerson(message)) {
        if (await forward({ from, subject, body: message.body }, null)) {
          tally.forwarded += 1

          // Written after the notice so a failed notice is retried; without the row the message would be forwarded every run.
          const filed = await db.from('outreach_messages').insert({
            prospect_id: null,
            direction: 'inbound',
            subject,
            body_text: field(message.body, BODY_LIMIT),
            from_address: from,
            to_address: to,
            status: 'received',
            provider_id: providerId,
            sent_at: arrived,
          })
          if (filed.error) throw new Error(filed.error.message)
          counts.changed += 1
        }
      }
      tally.ignored += 1
      continue
    }

    // Stop at the cap instead of recording: a recorded message is never read again, so it would never be forwarded.
    if (tally.forwarded >= FORWARD_LIMIT) {
      counts.examined -= 1
      tally.deferred = fresh.length - counts.examined
      break
    }

    const asked = readOptOut(message.body)
    // Auto-replies must not mark a prospect replied. Opt-out is read first, so "stop" under an automatic subject still counts.
    const machine = asked.optOut
      ? { auto: false, phrase: null }
      : readAutoReply(subject, message.body)

    if (!machine.auto) {
      const stage = await db
        .from('outreach_prospects')
        .update({
          stage: asked.optOut ? 'unsubscribed' : 'replied',
          replied_at: prospect.replied_at ?? now,
        })
        .eq('id', prospect.id)
      if (stage.error) throw new Error(stage.error.message)

      if (!asked.optOut) {
        await carryReply(db, prospect, message, now)
      }
    }

    if (asked.optOut) {
      // The stage stops this pipeline; suppression keeps the address off every other list.
      const held = await db
        .from('suppression')
        .upsert(
          { email: from, reason: 'unsubscribed', note: `outreach reply: ${asked.phrase}` },
          { onConflict: 'email', ignoreDuplicates: true }
        )
      if (held.error) throw new Error(held.error.message)

      const listed = await db
        .from('subscribers')
        .update({ status: 'unsubscribed', unsubscribed_at: now })
        .eq('email', from)
        .neq('status', 'unsubscribed')
      if (listed.error) throw new Error(listed.error.message)
    }

    // Written last: a later run skips messages with this row, so a failure above must leave it unwritten.
    const recorded = await db.from('outreach_messages').insert({
      prospect_id: prospect.id,
      direction: 'inbound',
      subject,
      body_text: field(message.body, BODY_LIMIT),
      from_address: from,
      to_address: to,
      status: 'received',
      intent: asked.optOut ? 'opt_out' : machine.auto ? 'auto_reply' : null,
      intent_phrase: asked.optOut
        ? field(asked.phrase, PHRASE_LIMIT)
        : machine.auto
          ? field(machine.phrase, PHRASE_LIMIT)
          : null,
      provider_id: providerId,
      sent_at: arrived,
    })
    if (recorded.error) throw new Error(recorded.error.message)

    // After the row so a stored reply is never lost. Auto-replies are filed but not forwarded.
    if (!machine.auto && tally.forwarded < FORWARD_LIMIT) {
      if (await forward({ from, subject, body: message.body }, prospect)) tally.forwarded += 1
    }

    if (asked.optOut) tally.optOuts += 1
    else if (machine.auto) tally.automatic += 1
    else tally.replies += 1

    counts.changed += 1
  }

  const reach = await reconcileReach(db, counts)

  return { read: messages.length, fresh: fresh.length, ...reach, ...tally, ...unfiled }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({ request, response, job: 'watch', work })
}
