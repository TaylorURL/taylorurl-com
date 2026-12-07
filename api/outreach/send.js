// Sends outreach only when sending_enabled is on in `outreach_settings` and OUTREACH_SEND_ARMED is
// set; otherwise it drafts. Never writes to `subscribers`: a cold message is not consent.

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { randomUUID } from 'node:crypto'
import nodemailer from 'nodemailer'
import { runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'
import { wait } from '../../lib/utils/time/WaitUtility.js'
import { field } from '../../lib/utils/db/FieldUtility.js'
import { columnMissing } from '../../lib/services/db/RowService.js'
import {
  FOLLOW_UP_DAYS,
  FOLLOW_UP_LIMIT,
  FOLLOW_UPS_PER_RUN,
  SEND_PER_RUN_MAX,
} from '../../lib/utils/outreach/sending/SendLimitUtility.js'
import { dueBy, localDay } from '../../lib/utils/outreach/sending/ScheduleUtility.js'
import {
  catchUpOf,
  endCatchUp,
  firstLettersFor,
  followUpsFor,
  heldOf,
} from '../../lib/services/outreach/sending/CatchUpService.js'
import {
  candidates,
  chainDueBy,
  dueFollowUps,
  existingMessages,
  firstMessages,
  followUpColumns,
  homeStage,
  coldChainOf,
  queueFor,
  sendWindow,
  sentToday,
  suppressed,
  variantSettings,
  writtenTo,
} from '../../lib/services/outreach/sending/QueueService.js'
import {
  OUTREACH_ORIGIN,
  homeUrl,
  partOfDay,
  renderHtml,
  renderPlainHtml,
  renderPlainText,
  renderText,
  workFor,
  workUrl,
} from '../../lib/utils/outreach/OutreachMessageUtility.js'
import { firstNameOf } from '../../lib/utils/outreach/FirstNameUtility.js'
import { BIO_PHONE } from '../../lib/utils/mail/BioUtility.js'
import { ensureShot } from '../../lib/services/outreach/audit/ShotService.js'
import {
  CHAIN_REGISTRY,
  VARIANTS,
  familyAhead,
  familyOf,
  letterSourceOf,
  liveAhead,
  pickVariant,
  withSettings,
} from '../../lib/utils/outreach/VariantUtility.js'
import { deskMessage, deskPatch } from '../../lib/utils/outreach/sending/DeskStepUtility.js'
import { segmentOf } from '../../lib/utils/outreach/SegmentUtility.js'
import {
  Undeliverable,
  assertDeliverable,
  checkAddress,
} from '../../lib/utils/outreach/prospects/AddressUtility.js'
import {
  MailboxClosed,
  assertMailboxOpen,
  mailboxClosedReason,
  mailboxRefusalOf,
  mailboxStopOf,
  noteCarried,
  readMailbox,
  restIfRefused,
  restingNow,
} from '../../lib/utils/outreach/sending/MailboxUtility.js'
import {
  envelopeOf,
  noteSent,
  pickSender,
  readSenders,
  senderFor,
  studioSender,
  withMailbox,
} from '../../lib/utils/outreach/sending/SenderUtility.js'

const SMTP_HOST = process.env.OUTREACH_SMTP_HOST || 'smtp.gmail.com'
const SMTP_PORT = Number(process.env.OUTREACH_SMTP_PORT || 465)
/** Where a sender marked `relay` goes; see lib/utils/outreach/sending/SenderUtility.js. */
const RELAY_HOST = process.env.OUTREACH_RELAY_HOST || 'smtp-relay.gmail.com'
const SMTP_USER = process.env.OUTREACH_SMTP_USER || ''
const SMTP_PASSWORD = process.env.OUTREACH_SMTP_PASSWORD || ''

// The switch the console cannot reach. Anything but the exact word leaves sending closed.
const ARMED = process.env.OUTREACH_SEND_ARMED === 'true'

// Falls back to the studio's number: every message must offer a way to reach a person.
const REPLY_PHONE = process.env.OUTREACH_REPLY_PHONE || BIO_PHONE

/** Spacing between sends, so a run never arrives as a burst. Reminders always wait the widest. */
const SPACING_MAX_MS = 20_000
const SPACING_MIN_MS = 3_000
const SEND_TIMEOUT_MS = 20_000

// The delivery figure only spaces letters evenly; the deadline check uses the worst case.
const FIRST_LETTERS_SPAN_MS = 200_000
const DELIVERY_MS = 4_000

/**
 * The wait after each first letter of a run carrying `count`; more letters close the gaps, down to the floor.
 * @param {number} count Letters this run is about to send.
 * @returns {number} Milliseconds.
 */
export function spacingFor(count) {
  if (count <= 1) return SPACING_MAX_MS
  const even = Math.floor(FIRST_LETTERS_SPAN_MS / count) - DELIVERY_MS
  return Math.min(SPACING_MAX_MS, Math.max(SPACING_MIN_MS, even))
}

// The whole capture, retries included, gets this long. One of the four figures SEND_PER_RUN_MAX is derived from.
const SHOT_WARM_MS = 25_000

// Both bounds hold and the tighter wins. A write that still fails ends the run, so this is paid at most once.
const STATUS_ATTEMPTS = 3
const STATUS_WINDOW_MS = 2_000
/** The first pause between attempts, doubled for each one after it. */
const STATUS_BACKOFF_MS = 200

export const config = { maxDuration: 300 }

// One budget for both sending loops, since two separate counts can overrun the platform's five minutes.
// The reserve is for the reads at the top and the writes at the bottom.
const RUN_BUDGET_MS = 250_000
// Worst case one message needs before it is worth starting: two four-second resolver tries, a send timeout and the spacing.
const firstLetterNeedsMs = spacing => 8_000 + SEND_TIMEOUT_MS + spacing
const FOLLOW_UP_NEEDS_MS = SEND_TIMEOUT_MS + SPACING_MAX_MS

/**
 * Where a prospect's unsubscribe link points; also used as the `List-Unsubscribe` header.
 * @param {string} token The prospect's `unsub_token`.
 * @param {string} [origin] Host of the sending address, so the link matches the letter's domain.
 * @returns {string} The absolute URL, or an empty string when the row has no token.
 */
export function unsubscribeUrl(token, origin = OUTREACH_ORIGIN) {
  return token ? `${origin}/api/outreach/unsubscribe?token=${encodeURIComponent(token)}` : ''
}

/**
 * The message one prospect gets, laid out and in plain text, from one content object.
 * @param {object} prospect Row from `outreach_prospects`.
 * @param {string|null} [shot] The stored capture of the business's page.
 * @param {string|null} [track] Token the message's images and links carry.
 * @param {object|null} [variant] Opener to use; defaults to the first live variant that fits.
 * @param {{prior?: {subject: string}|null, at?: Date, origin?: string}} [context] The letter this one
 *   threads under, the moment it is written for, and the sending host.
 * @returns {{ subject: string, text: string, html: string, variant: string }}
 * @throws {Error} When no variant fits the prospect.
 */
export function compose(
  prospect,
  shot = null,
  track = null,
  variant = pickVariant(prospect),
  context = {}
) {
  if (!variant) {
    throw new Error(
      `no variant fits ${prospect.id ?? prospect.name}: it reads as ${segmentOf(prospect)}`
    )
  }

  // Naming the prospect's own town twice reads as a template filling itself in.
  const ANCHOR_TOWNS = ['baytown', 'houston']

  // The town leads because readers check it first.
  function serviceArea(town) {
    if (!town) return 'around Baytown, Houston and the rest of Southeast Texas'
    if (ANCHOR_TOWNS.includes(town.toLowerCase())) return `in ${town} and the surrounding area`
    return `in ${town} and across the Baytown and Houston area`
  }
  const where = serviceArea(prospect.town)
  const work = workFor(prospect)
  const origin = context.origin ?? OUTREACH_ORIGIN
  // The portfolio is passed only for paused families; the sending letter offers one address, under the sign-off.
  const opener = variant.open(prospect, where, shot, {
    ...context,
    work,
    phone: REPLY_PHONE,
    site: workUrl(track, origin),
  })
  const contact = {
    phone: REPLY_PHONE,
    unsubscribe: unsubscribeUrl(prospect.unsub_token, origin),
  }

  // The one letter greeted by name, since a typed note opens with the person's name when the address gives one.
  if (opener.plain) {
    const message = {
      subject: opener.subject,
      greeting: firstNameOf(prospect.email),
      // Fixed at write time; a draft held past noon is rewritten before it goes.
      at: context.at ?? new Date(),
      paragraphs: opener.paragraphs,
      track,
      origin,
      // The List-Unsubscribe header `deliver` adds goes either way.
      contact: {
        unsubscribe: variant.unsubscribeLink === false ? null : contact.unsubscribe,
        site: homeUrl(track),
      },
      styled: variant.styled !== false,
    }
    return {
      subject: message.subject,
      text: renderPlainText(message),
      html: renderPlainHtml(message),
      variant: variant.id,
    }
  }

  const message = {
    subject: opener.subject,
    marker: opener.marker,
    // A business name in the salutation reads as a mail merge.
    greeting: 'there',
    lines: opener.lines,
    figure: opener.figure,
    after: opener.after,
    close: opener.close,
    work,
    track,
    origin,
    contact,
  }

  return {
    subject: message.subject,
    text: renderText(message),
    html: renderHtml(message),
    variant: variant.id,
  }
}

const transports = new Map()

/** One transport per login and host, reused for the function instance. */
function mailer(login = null, relay = false) {
  const auth = login ?? { user: SMTP_USER, pass: SMTP_PASSWORD }
  const host = relay ? RELAY_HOST : SMTP_HOST
  const key = `${auth.user}@${host}`
  if (!transports.has(key)) {
    transports.set(
      key,
      nodemailer.createTransport({
        host,
        port: SMTP_PORT,
        secure: SMTP_PORT === 465,
        auth,
        connectionTimeout: SEND_TIMEOUT_MS,
        greetingTimeout: SEND_TIMEOUT_MS,
        socketTimeout: SEND_TIMEOUT_MS,
      })
    )
  }
  return transports.get(key)
}

/**
 * Every address a cold letter may leave from, with its room for the day.
 * @throws {Error} When the row names no address and the deployment has no login.
 */
export async function readRoster(db, settings, now = new Date()) {
  const roster = await readSenders(
    db,
    settings,
    { primary: SMTP_USER, origin: OUTREACH_ORIGIN },
    now
  )
  if (!roster.senders.length) {
    throw new Error(
      'no from address; set from_address in outreach_settings or OUTREACH_SMTP_USER on the deployment'
    )
  }
  return withMailbox(roster, restingNow(db, settings, now) ?? { open: true })
}

/** The sender both the draft and the send carry. */
export function sender(settings) {
  const address = settings.from_address || SMTP_USER
  if (!address) {
    throw new Error(
      'no from address; set from_address in outreach_settings or OUTREACH_SMTP_USER on the deployment'
    )
  }
  return { name: settings.from_name || 'TaylorURL', address }
}

/**
 * Sends one proof letter to the studio's own inbox through the same mail server.
 * Writes nothing and adds no unsubscribe header, since a proof is on no list.
 * @param {{from: object, sender?: object, to: string, subject: string, text: string, html: string}} message
 * @param {() => object} [transport] The mail client, built once per instance.
 * @returns {Promise<string>} The id the mail server accepted it under.
 * @throws {Error} When the deployment has no mail login to send with.
 */
export async function deliverProof(
  { from, sender: on = null, to, subject, text, html },
  transport = mailer
) {
  if (!SMTP_USER || !SMTP_PASSWORD) {
    throw new Error(
      'the deployment has no mail login; set OUTREACH_SMTP_USER and OUTREACH_SMTP_PASSWORD'
    )
  }
  const sent = await transport(on?.login ?? null, Boolean(on?.relay)).sendMail({
    from,
    to,
    subject,
    text,
    html,
  })
  return field(sent?.messageId, 500)
}

// The token is minted here because the message quotes it before its row exists.
function lettered(prospect, from, shot, variant, chain) {
  const track = randomUUID()
  const { subject, text, html } = compose(prospect, shot, track, variant, {
    prior: chain.prior ?? null,
    origin: from.origin,
  })
  return {
    subject,
    body_text: text,
    body_html: html,
    from_address: from.address,
    to_address: String(prospect.email).toLowerCase(),
    track_token: track,
    variant_id: variant.id,
    // Stored rather than inferred later from the variant id, which breaks when a chain is added.
    chain: variant.chain,
    channel: variant.channel,
    ...(chain.ready ? { step: chain.step ?? 1 } : {}),
  }
}

// The prospect write requires the row to still be empty, so a concurrent run's choice is not overturned.
async function draft(db, prospect, from, shot, variant, chain = {}) {
  const letter = lettered(prospect, from, shot, variant, chain)
  const { data, error } = await db
    .from('outreach_messages')
    .insert({ prospect_id: prospect.id, direction: 'outbound', status: 'drafted', ...letter })
    .select('id, subject, body_text, body_html, to_address')
    .single()
  if (error) throw new Error(error.message)

  await stamp(db, prospect, variant, chain.step ?? 1)
  return data
}

// Only a first letter stamps. The write matches the variant read earlier, so a concurrent run's answer is not overturned.
async function stamp(db, prospect, variant, step) {
  const before = prospect.variant_id ?? null
  if (step !== 1 || before === variant.id) return
  const write = db
    .from('outreach_prospects')
    .update({ variant_id: variant.id, variant_assigned_at: new Date().toISOString() })
    .eq('id', prospect.id)
  const given = await (before === null
    ? write.is('variant_id', null)
    : write.eq('variant_id', before))
  if (given.error) throw new Error(given.error.message)
  prospect.variant_id = variant.id
}

// Rewrites a held draft in place with a new token. Only a row still at 'drafted' is touched.
async function redraft(db, held, prospect, from, shot, variant, chain = {}) {
  const letter = lettered(prospect, from, shot, variant, chain)
  const { data, error } = await db
    .from('outreach_messages')
    .update(letter)
    .eq('id', held.id)
    .eq('status', 'drafted')
    .select('id, subject, body_text, body_html, to_address')
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return held

  await stamp(db, prospect, variant, chain.step ?? 1)
  return data
}

// Records a holdout on the prospect only; no message row, since there is no message.
async function hold(db, prospect, holdout) {
  const given = await db
    .from('outreach_prospects')
    .update({ variant_id: holdout.id, variant_assigned_at: new Date().toISOString() })
    .eq('id', prospect.id)
    .is('variant_id', null)
  if (given.error) throw new Error(given.error.message)
  prospect.variant_id = holdout.id
}

/**
 * One sending address Gmail refused, shut for the rest of this run. It is its own kind because
 * the plain Error it used to be carried none of nodemailer's fields, so `mailboxRefusalOf` could
 * no longer read it back and a caller had to treat a refused login as an unexplained fault.
 */
export class SenderShut extends Error {
  constructor(address, refusal) {
    super(`${address} was refused by Gmail (${refusal.kind}), shut for this run`)
    this.name = 'SenderShut'
    this.address = address
    this.kind = refusal.kind
    this.said = refusal.said
  }
}

/**
 * Hands one message to the mail server and returns its message id. Checks the address and mailbox
 * here so every route is guarded; a Gmail refusal rests the studio mailbox.
 * @param {object} db A service-role client, which holds the domain cache.
 * @param {() => object} [transport] The mail client, built once per instance.
 * @throws {Undeliverable} Before the transport is touched, when the address fails.
 * @throws {MailboxClosed} Before the transport is touched, when the mailbox is resting or full.
 * @throws {SenderShut} When Gmail refused this address itself, which shuts it for the run.
 */
export async function deliver(db, message, from, unsubscribe, transport = mailer, thread = null) {
  await assertDeliverable(db, message.to_address)
  // Only the studio's own login answers to the studio's mailbox.
  if (studioSender(from)) await assertMailboxOpen(db)
  let sent
  try {
    sent = await transport(from.login ?? null, Boolean(from.relay)).sendMail({
      from: envelopeOf(from),
      to: message.to_address,
      subject: message.subject,
      text: message.body_text,
      html: message.body_html || undefined,
      ...(thread?.inReplyTo ? { inReplyTo: thread.inReplyTo, references: thread.inReplyTo } : {}),
      ...(unsubscribe
        ? {
            headers: {
              'List-Unsubscribe': `<${unsubscribe}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          }
        : {}),
    })
  } catch (cause) {
    // Only a refusal under the studio's login rests the studio mailbox. Another mailbox is shut
    // for this run and only this letter fails, so the others go on.
    if (studioSender(from)) {
      await restIfRefused(db, cause)
      throw cause
    }
    const refusal = mailboxRefusalOf(cause)
    if (!refusal) throw cause
    from.today = from.daily ?? from.today
    throw new SenderShut(from.address, refusal)
  }
  if (studioSender(from)) noteCarried(db)
  return field(sent?.messageId, 500)
}

/**
 * Records a delivered message, retrying because a lost status re-sends the same cold email. The update is idempotent.
 * @param {object} db A service-role client.
 * @param {object} message The row the transport was handed.
 * @param {string|null} providerId What the mail server called it.
 * @param {string} at The moment it left.
 * @throws {Error} When every attempt inside the window is refused.
 */
async function markSent(db, message, providerId, at) {
  const closes = Date.now() + STATUS_WINDOW_MS
  let pause = STATUS_BACKOFF_MS
  let refusal = null

  for (let attempt = 1; attempt <= STATUS_ATTEMPTS; attempt += 1) {
    const written = await db
      .from('outreach_messages')
      .update({ status: 'sent', sent_at: at, provider_id: providerId, error: null })
      .eq('id', message.id)
    if (!written.error) return
    refusal = written.error

    if (attempt === STATUS_ATTEMPTS || Date.now() + pause >= closes) break
    console.error(
      'outreach send: %s: recording the send, attempt %d: %s',
      message.to_address,
      attempt,
      refusal.message
    )
    await wait(pause)
    pause *= 2
  }

  throw new Error(refusal.message)
}

/** Files a message the transport refused, with the reason it refused it for. */
async function markFailed(db, message, refused) {
  const marked = await db
    .from('outreach_messages')
    .update({ status: 'failed', error: String(refused.message).slice(0, 1000) })
    .eq('id', message.id)
  if (marked.error) throw new Error(marked.error.message)
}

/**
 * Warms the screenshot service before the draft, because its first answer is a holding image with its own logo.
 * Waits no longer than SHOT_WARM_MS; a plain letter shows no picture and skips it.
 * @param {object} prospect Row from `outreach_prospects`.
 * @param {object|null} [letter] The letter about to be written; a held draft passes none.
 */
async function warmShot(db, prospect, letter = null) {
  if (!letter || letter.plain) return null
  // A business with no site of its own gets an opener with no capture.
  if (prospect.site_kind === 'social' || !prospect.website) return null
  return ensureShot(db, prospect, { budgetMs: SHOT_WARM_MS })
}

/**
 * Files an address check on the prospect; only a settled refusal moves the stage. Without these
 * columns the refusal still holds and only its record is lost.
 * @param {object} db A service-role client.
 * @param {object} prospect Row from `outreach_prospects`.
 * @param {{verdict: string, reason: string|null}} check
 * @param {string} [waitsAt] Where an unsettled prospect goes once it has already been claimed.
 */
export async function markAddress(db, prospect, check, waitsAt) {
  const patch = {
    email_verdict: check.verdict,
    email_check_reason: check.reason,
    email_checked_at: new Date().toISOString(),
  }
  if (check.verdict === 'undeliverable') patch.stage = 'undeliverable'
  else if (waitsAt) patch.stage = waitsAt

  const { error } = await db.from('outreach_prospects').update(patch).eq('id', prospect.id)
  if (error && !columnMissing(error)) throw new Error(error.message)
  if (error) {
    console.error('outreach send: %s: recording the address check: %s', prospect.id, error.message)
    return
  }
  prospect.stage = patch.stage ?? prospect.stage
}

export async function work({ db, settings, counts }) {
  // Started before the reads, so they spend from the same budget.
  const endsAt = Date.now() + RUN_BUDGET_MS
  const armed = Boolean(settings.sending_enabled) && ARMED
  if (armed && (!SMTP_USER || !SMTP_PASSWORD)) {
    throw new Error('sending is armed but OUTREACH_SMTP_USER or OUTREACH_SMTP_PASSWORD is not set')
  }

  // Outside the window a run still drafts, for the next run inside it to send. A catch-up's
  // held letters stay out of the day's cap; `backlog` lifts the limits while it is open.
  const catchUp = catchUpOf(settings, new Date())
  const window = sendWindow(new Date(), catchUp)
  const sending = armed && window.open

  // A closed mailbox gets nothing drafted and the queue keeps its places. A drafting-only run does not ask.
  if (sending) {
    const mailbox = await readMailbox(db, new Date(), settings)
    if (!mailbox.open) {
      return {
        sending,
        window,
        skipped: `the mailbox is closed: ${mailbox.reason}`,
        note: `Nothing was drafted or sent, because the mailbox is closed: ${mailbox.reason}`,
      }
    }
  }

  const held = sending && catchUp.today ? await heldOf(db, catchUp) : null
  const backlog = catchUp.active ? held : null

  // A variant paused in the console stops being chosen next run; a business already holding it keeps it.
  const stored = await variantSettings(db)
  const variants = withSettings(VARIANTS, stored)

  // Until the chain columns exist, only first letters go and no step is recorded.
  const ready = await followUpColumns(db)

  const first = await firstLetters({
    db,
    settings,
    counts,
    sending,
    window,
    variants,
    ready,
    endsAt,
    heldBack: held,
    backlog,
  })
  // Follow-ups are never left as drafts, and fall outside the cap and the ramp.
  const later =
    sending && ready && !first.stoppedBy && !first.mailboxClosed
      ? await followUps({ db, settings, counts, variants, endsAt, backlog, catchUp })
      : { followed: 0, closed: 0, deferred: 0 }

  // The first refusal ends the catch-up for every sender, so none keeps knocking on a refusing mailbox.
  const stoppedBy = first.stoppedBy ?? later.stoppedBy ?? null
  if (backlog && stoppedBy) await endCatchUp(db, stoppedBy)
  const mailboxClosed = first.mailboxClosed ?? later.mailboxClosed ?? null
  const caughtUp = (first.caughtUp ?? 0) + (later.caughtUp ?? 0)
  const stopped = stoppedBy
    ? ` The mail server refused a send, and the run stopped there: ${stoppedBy}`
    : mailboxClosed
      ? ` The run stopped where the mailbox closed: ${mailboxClosed}`
      : ''
  const note = backlog
    ? `Catch-up: ${first.caughtUp ?? 0} held first letters and ${later.caughtUp ?? 0} held follow-ups went this run.` +
      (stoppedBy
        ? ` The mail server refused a send, so the catch-up is closed: ${stoppedBy}`
        : '') +
      (mailboxClosed ? ` The run stopped where the mailbox closed: ${mailboxClosed}` : '')
    : stopped.trim() || undefined
  return {
    ...first,
    ...later,
    ...(backlog ? { caughtUp, stoppedBy } : {}),
    ...(mailboxClosed ? { mailboxClosed } : {}),
    ...(note ? { note } : {}),
  }
}

/**
 * A key two moments share only inside one half of one Texas day.
 * A draft from another key has a stale greeting or stale copy.
 */
const writtenFor = at => `${localDay(at).date}:${partOfDay(at)}`

/** The first letters a run owes: the day's cap spread across the window. */
async function firstLetters({
  db,
  settings,
  counts,
  sending,
  window,
  variants,
  ready,
  endsAt,
  heldBack = null,
  backlog = null,
}) {
  // Sends only what the schedule says is due by now, so a missed run catches up and close runs don't
  // both send. A catch-up's held letters skip the cap; the addresses' room bounds the day.
  const roster = await readRoster(db, settings)
  const already = await sentToday(db, { firstOnly: ready, except: heldBack?.prospects })
  const cap = Math.min(settings.daily_cap, already + roster.capacity)
  const due = dueBy(cap, new Date())
  const owed = Math.max(Math.min(cap, due) - already, 0)
  const allowance = Math.min(owed, SEND_PER_RUN_MAX)
  if (allowance <= 0 && !backlog?.firstLetters.size) {
    const capped = already >= cap
    return { sending, allowance: 0, capped, waiting: !capped, due, already, window }
  }

  const rows = await candidates(db)
  if (!rows.length) return { sending, allowance, queue: 0, window }

  const addresses = rows.map(row => String(row.email).toLowerCase())
  const suppressedHere = await suppressed(db, addresses)
  // Two listings of one business share a mailbox; without this the second gets another first letter.
  const alreadyWritten = await writtenTo(db, addresses)
  const messages = await existingMessages(
    db,
    rows.map(row => row.id)
  )

  // Repairs claims left by a run that never came back: 'sent' finishes the row, no live message
  // sends it back to wait. The local stage moves too, so the queue acts on it this run.
  let repaired = 0
  for (const prospect of rows) {
    if (prospect.stage !== 'queued') continue
    const existing = messages.get(prospect.id)
    if (existing && existing.status !== 'sent') continue

    const update = existing
      ? { stage: 'contacted', contacted_at: existing.sent_at ?? new Date().toISOString() }
      : { stage: homeStage(prospect) }
    const written = await db.from('outreach_prospects').update(update).eq('id', prospect.id)
    if (written.error) throw new Error(written.error.message)

    prospect.stage = update.stage
    counts.changed += 1
    repaired += 1
  }

  // Only the lawsuit chain starts here; others wait on their draft preview. The repair above covers every chain.
  const queue = queueFor({
    candidates: rows.filter(row => coldChainOf(row)),
    held: suppressedHere,
    written: alreadyWritten,
    messages,
    sending,
  })

  const { run } = firstLettersFor(queue, allowance, backlog)
  const spacing = spacingFor(run.length)
  const tally = {
    drafted: 0,
    sent: 0,
    failed: 0,
    repaired,
    refused: 0,
    unsettled: 0,
    unmatched: 0,
    held: 0,
    // Had the allowance but not the minutes; they keep their place.
    postponed: 0,
    // Businesses left for the next day because no address had room for them.
    unsent: 0,
    // A catch-up's held letters sent, and the refusal that ended it.
    caughtUp: 0,
    stoppedBy: null,
    mailboxClosed: null,
  }

  for (const [position, prospect] of run.entries()) {
    // Checked before spending anything, so a stopped run leaves the queue as it found it.
    if (sending && Date.now() + firstLetterNeedsMs(spacing) > endsAt) {
      tally.postponed += run.length - position
      break
    }
    // Asked per business, so a mailbox that closed mid-run stops before a draft and a claim.
    const closed = sending ? await mailboxClosedReason(db) : null
    if (closed) {
      tally.mailboxClosed = closed
      tally.postponed += run.length - position
      break
    }
    counts.examined += 1

    // A draft under a retired family or no letter is rewritten in place. A merely paused letter
    // stays, so a brief console switch doesn't rewrite words already reviewed.
    const held = messages.get(prospect.id)
    const under = held ? (variants.find(one => one.id === held.variant_id) ?? null) : null
    const stale = Boolean(
      held &&
      (!under ||
        !liveAhead(variants, segmentOf(prospect), 1, familyOf(under), letterSourceOf(prospect)))
    )
    const variant = held && !stale ? null : pickVariant(prospect, variants, Math.random())
    if (!variant && (!held || stale)) {
      tally.unmatched += 1
      continue
    }

    // A sending run rewrites a draft from another half-day, since its greeting and copy may be stale.
    const dated = Boolean(
      held &&
      !stale &&
      sending &&
      under?.plain &&
      writtenFor(new Date(held.created_at)) !== writtenFor(new Date())
    )

    // Checked before the capture and draft: a dead address wastes both, switches or not.
    const check = await checkAddress(db, prospect.email)
    if (check.verdict !== 'deliverable') {
      await markAddress(db, prospect, check)
      counts.changed += 1
      if (check.verdict === 'undeliverable') tally.refused += 1
      else tally.unsettled += 1
      continue
    }

    // Holdouts pass the same address check, so the two slices differ only in the message.
    if (variant?.holdout) {
      await hold(db, prospect, variant)
      counts.changed += 1
      tally.held += 1
      continue
    }

    // A draft keeps its address while it has room; otherwise it is rewritten, since its links name the first.
    const usable = one => Boolean(one?.open && one.daily - one.today > 0)
    const kept = held ? senderFor(roster.senders, held.from_address) : null
    const moved = Boolean(held && !usable(kept))
    const from = usable(kept)
      ? kept
      : (pickSender(roster.senders, prospect) ?? (sending ? null : roster.senders[0]))
    if (!from) {
      tally.unsent += run.length - position
      break
    }

    // The capture comes before the draft because the draft is the HTML that goes out.
    const shot = await warmShot(db, prospect, variant)
    // A retired letter gets a fresh pick; a stale greeting or moved address keeps the letter it named.
    const rewriting = stale ? variant : dated || moved ? under : null
    const message = rewriting
      ? await redraft(db, held, prospect, from, shot, rewriting, { ready, step: 1 })
      : (held ?? (await draft(db, prospect, from, shot, variant, { ready, step: 1 })))

    if (!sending) {
      counts.changed += 1
      tally.drafted += 1
      continue
    }

    // Claimed before the transport, so a run dying mid-send leaves it 'queued', not back in line.
    const home = homeStage(prospect)
    const claimed = await db
      .from('outreach_prospects')
      .update({ stage: 'queued' })
      .eq('id', prospect.id)
    if (claimed.error) throw new Error(claimed.error.message)

    // Only the transport is caught: a later bookkeeping failure must not mark a delivered message 'failed'.
    let providerId = null
    let refused = null
    try {
      providerId = await deliver(db, message, from, unsubscribeUrl(prospect.unsub_token))
    } catch (cause) {
      refused = cause
    }

    // A mailbox refusal is not a failed letter: the draft stays and the prospect returns, so the same
    // words go once it opens. Every letter behind this one would be refused too.
    if (refused instanceof MailboxClosed) {
      const returned = await db
        .from('outreach_prospects')
        .update({ stage: home })
        .eq('id', prospect.id)
      if (returned.error) throw new Error(returned.error.message)
      tally.mailboxClosed = refused.reason
      tally.postponed += run.length - position
      break
    }

    if (refused) {
      console.error('outreach send: %s failed: %s', message.to_address, refused.message)
      await markFailed(db, message, refused)
      // The transport guard caught a bad address, so file it by verdict instead of retrying.
      if (refused instanceof Undeliverable) {
        await markAddress(db, prospect, refused, home)
        if (refused.verdict === 'undeliverable') tally.refused += 1
        else tally.unsettled += 1
      } else {
        const returned = await db
          .from('outreach_prospects')
          .update({ stage: home })
          .eq('id', prospect.id)
        if (returned.error) throw new Error(returned.error.message)
        tally.failed += 1
        // A mailbox refusal, or any refusal during a catch-up, stops sending here.
        const stop = mailboxStopOf(refused)
        if (backlog || stop) {
          tally.stoppedBy = String(stop ?? refused.message ?? refused).slice(0, 300)
          tally.postponed += run.length - position - 1
          break
        }
      }
    } else {
      const now = new Date().toISOString()
      await markSent(db, message, providerId, now)
      noteSent(from)
      // `contacted_at` is set only for a message that left; the queue reads it to leave the business alone.
      const moved = await db
        .from('outreach_prospects')
        .update({
          stage: 'contacted',
          contacted_at: now,
          ...(ready ? { step: 1, next_due_at: dueAfter(now) } : {}),
        })
        .eq('id', prospect.id)
      if (moved.error) throw new Error(moved.error.message)
      counts.changed += 1
      tally.sent += 1
      if (backlog?.firstLetters.has(prospect.id)) tally.caughtUp += 1
    }

    if (position + 1 < run.length) await wait(spacing)
  }

  return { sending, allowance, due, already, queue: queue.length, window, ...tally }
}

const DAY_MS = 24 * 60 * 60 * 1000
/**
 * When the next step falls due, counted from the chain's first letter so a late step doesn't push
 * the rest back. A day already past is owed now.
 * @param {object} chain The manifest.
 * @param {number} step The step that has just gone.
 * @param {string|null} firstAt When the first letter went.
 * @param {Date} now
 * @returns {string|null} An ISO moment, or null when the chain has no next step.
 */
export function nextDueFor(chain, step, firstAt, now = new Date()) {
  const day = CHAIN_REGISTRY.dueAt(chain, step + 1)
  if (day === null) return null
  const base = Date.parse(firstAt ?? '')
  const from = Number.isFinite(base) ? base : now.getTime()
  const at = from + day * DAY_MS
  return new Date(Math.max(at, now.getTime())).toISOString()
}

export const dueAfter = (at, days = FOLLOW_UP_DAYS) =>
  new Date(new Date(at).getTime() + days * DAY_MS).toISOString()

/** A chain ended: the business keeps its stage and is owed nothing more. */
async function closeChain(db, prospect) {
  const done = await db
    .from('outreach_prospects')
    .update({ next_due_at: null })
    .eq('id', prospect.id)
  if (done.error) throw new Error(done.error.message)
  prospect.next_due_at = null
}

/**
 * The follow-ups owed now, sent after the first letters and outside the day's cap.
 * A step with every letter paused waits instead of being skipped.
 */
async function followUps({
  db,
  settings,
  counts,
  variants,
  endsAt,
  backlog = null,
  catchUp = null,
}) {
  const tally = {
    followed: 0,
    closed: 0,
    deferred: 0,
    caughtUp: 0,
    stoppedBy: null,
    mailboxClosed: null,
  }
  const now = new Date()

  // A catch-up's held follow-ups go first. Each failure pushed their due date a day, so the read
  // reaches a day past the catch-up's start.
  let due
  let owedBack = new Set()
  if (backlog) {
    const reach = Math.max(now.getTime(), Date.parse(catchUp.from) + DAY_MS)
    const chain = await chainDueBy(db, new Date(reach))
    const { back, rest } = followUpsFor(chain, backlog, catchUp, now, FOLLOW_UP_LIMIT)
    owedBack = new Set(back.map(prospect => prospect.id))
    due = back.concat(rest)
  } else {
    due = await dueFollowUps(db, now)
  }
  if (!due.length) return tally
  const backGap = spacingFor(owedBack.size)

  const held = await suppressed(
    db,
    due.map(row => String(row.email ?? '').toLowerCase())
  )
  const first = await firstMessages(
    db,
    due.map(row => row.id)
  )
  // Leaves from the first letter's address so it threads and replies come back there; outside the address's room.
  const roster = await readRoster(db, settings)

  // A business whose step is all paused is skipped, not counted, so it doesn't spend others' slots.
  let handed = 0
  let handedOwn = 0
  for (const prospect of due) {
    const back = owedBack.has(prospect.id)
    if (!back && handedOwn >= FOLLOW_UPS_PER_RUN) break
    // A business left here keeps its next_due_at and leads the next run.
    const gap = back ? backGap : SPACING_MAX_MS
    if (Date.now() + (back ? SEND_TIMEOUT_MS + gap : FOLLOW_UP_NEEDS_MS) > endsAt) break
    // Rechecked on the row so a wrong query answer can't put a business on the chain.
    if (prospect.stage !== 'contacted' || !prospect.next_due_at || !prospect.email) continue
    counts.examined += 1

    const address = String(prospect.email).toLowerCase()
    const step = (prospect.step ?? 1) + 1
    const segment = segmentOf(prospect)
    // Stays in the first letter's family while it still sends, then moves on.
    const family = familyAhead(prospect, variants, step)

    // Ends when nothing live remains at this step or later; deferring would hold the business silently.
    if (
      held.has(address) ||
      !liveAhead(variants, segment, step, family, letterSourceOf(prospect))
    ) {
      await closeChain(db, prospect)
      counts.changed += 1
      tally.closed += 1
      continue
    }

    const letter = pickVariant(prospect, variants, Math.random(), step)
    if (!letter) {
      tally.deferred += 1
      continue
    }

    // A phone step goes to the desk and spends no mail capacity, so a closed mailbox does not stop it.
    if (letter.channel !== 'email') {
      const chain = CHAIN_REGISTRY.chainOf(letter.id)
      const opened = first.get(prospect.id) ?? null
      const at = new Date()
      const noted = await db
        .from('outreach_messages')
        .insert(deskMessage(prospect, chain, step, letter.id, at))
      if (noted.error) throw new Error(noted.error.message)
      const owed = await db
        .from('outreach_prospects')
        .update({
          ...deskPatch(prospect, chain, step, at),
          next_due_at: nextDueFor(chain, step, opened?.sent_at ?? null, at),
        })
        .eq('id', prospect.id)
      if (owed.error) throw new Error(owed.error.message)
      counts.changed += 1
      tally.followed += 1
      continue
    }

    // Asked before drafting, so the business stays owed exactly as it was.
    const closed = await mailboxClosedReason(db)
    if (closed) {
      tally.mailboxClosed = closed
      break
    }

    const prior = first.get(prospect.id) ?? null
    const from = senderFor(roster.senders, prior?.from_address) ?? roster.senders[0]
    const shot = await warmShot(db, prospect, letter)
    const message = await draft(db, prospect, from, shot, letter, {
      ready: true,
      step,
      // Read by letters that say how long ago the first one went.
      prior: prior ? { subject: prior.subject, sent_at: prior.sent_at } : null,
    })

    if (handed) await wait(gap)
    handed += 1
    if (!back) handedOwn += 1

    let providerId = null
    let refused = null
    try {
      providerId = await deliver(
        db,
        message,
        from,
        unsubscribeUrl(prospect.unsub_token),
        undefined,
        prior?.provider_id ? { inReplyTo: prior.provider_id } : null
      )
    } catch (cause) {
      refused = cause
    }

    // Follow-ups never wait as drafts, so the draft is deleted; the next run rewrites it from the
    // unchanged step and due date.
    if (refused instanceof MailboxClosed) {
      const undone = await db
        .from('outreach_messages')
        .delete()
        .eq('id', message.id)
        .eq('status', 'drafted')
      if (undone.error) throw new Error(undone.error.message)
      tally.mailboxClosed = refused.reason
      break
    }

    if (refused) {
      console.error(
        'outreach send: follow-up to %s failed: %s',
        message.to_address,
        refused.message
      )
      await markFailed(db, message, refused)
      if (refused instanceof Undeliverable) {
        await markAddress(db, prospect, refused)
        await closeChain(db, prospect)
        tally.closed += 1
      } else {
        const later = await db
          .from('outreach_prospects')
          .update({ next_due_at: dueAfter(new Date(), 1) })
          .eq('id', prospect.id)
        if (later.error) throw new Error(later.error.message)
        tally.deferred += 1
        // A mailbox refusal, or any refusal in a catch-up, stops the run.
        const stop = mailboxStopOf(refused)
        if (backlog || stop) {
          counts.changed += 1
          tally.stoppedBy = String(stop ?? refused.message ?? refused).slice(0, 300)
          break
        }
      }
      counts.changed += 1
      continue
    }

    const now = new Date().toISOString()
    await markSent(db, message, providerId, now)
    // `liveAhead` decides whether to wait at all: a chain whose next step is switched off ends here.
    const next = liveAhead(variants, segment, step + 1, family, letterSourceOf(prospect))
      ? (nextDueFor(CHAIN_REGISTRY.chainOf(letter.id), step, prior?.sent_at ?? null, new Date()) ??
        dueAfter(now))
      : null
    const moved = await db
      .from('outreach_prospects')
      .update({ step, next_due_at: next })
      .eq('id', prospect.id)
    if (moved.error) throw new Error(moved.error.message)
    counts.changed += 1
    tally.followed += 1
    if (back) tally.caughtUp += 1
  }

  return tally
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({ request, response, job: 'send', work })
}
