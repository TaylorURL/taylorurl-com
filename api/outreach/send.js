/**
 * Writes the outreach message, and sends it only when both switches are open.
 *
 * What it does: picks prospects at stage 'audited' that carry an address, have
 * never been contacted and are not suppressed, composes one message for each
 * in both a laid-out and a plain form, and records it. Whether that message is
 * then handed to a mail server depends on two switches that are separate on
 * purpose: sending_enabled in `outreach_settings`, which the console turns,
 * and OUTREACH_SEND_ARMED on the deployment, which a person sets by hand. Both
 * are off unless set, and while either one is off the run does everything
 * except reach the transport, leaving both halves on the row as a draft to be
 * read.
 *
 * It opens one of the four outreach chains, and `coldChainOf` in
 * lib/services/outreach/sending/QueueService.js says which a business is on: the lawsuit
 * chain, for a business found in a website accessibility suit. It still sends
 * the second letter of a cold intro already begun, but it begins none: a cold
 * introduction never goes before a draft preview. Each is two letters, two
 * weeks apart, and then it ends. The draft preview chain is api/outreach/previews.js's and the new
 * business email is api/new-business/'s, so a business waiting on its draft
 * hears nothing from here.
 *
 * Ordering is still by audit score, worst first, because a business with a
 * slow site is the likeliest of them to want a new one even though the letter
 * does not say so. A business with no site of its own goes ahead of all of
 * them, and one nothing has measured goes behind. A prospect whose draft has
 * already been written waits at the front of that order once sending opens, so
 * what goes out is the message that was reviewed rather than a fresh
 * composition of it.
 *
 * The openers live under lib/utils/outreach/openers/, one file each, and
 * lib/utils/outreach/VariantUtility.js is the registry. `pickVariant` settles which entry
 * a business is written under, and every message carries the id it was
 * written under. `compose` assembles the chrome around the opener, and
 * lib/utils/outreach/OutreachMessageUtility.js renders the result twice.
 *
 * A prospect at 'queued' was claimed by a run that reached the transport and
 * never came back. Where its message came back 'sent' the delivery landed and
 * only the stage write was lost, so the row is repaired to 'contacted'. Where
 * the message is still a draft and old enough that no live invocation could
 * hold it, the claim is released and the same drafted text goes out. Neither
 * recovery needs a statement written by hand.
 *
 * Every message carries a one-click way off the list: the prospect's own
 * unsub_token, in the footer of both halves and in the RFC 8058 headers, all
 * pointing at api/outreach/unsubscribe. The reply route in watch.js is the
 * safety net beside it rather than the only door.
 *
 * Every address is verified before a message is written for it and again in
 * front of the transport, against lib/utils/outreach/prospects/AddressUtility.js. A prospect whose
 * address cannot receive mail moves to 'undeliverable' carrying the reason and
 * stays in the table, so the console says why a business was never written to
 * and a later run can take the reading again. A prospect whose reading could
 * not be settled at all keeps its place in the queue.
 *
 * What it reads: OUTREACH_SMTP_USER and OUTREACH_SMTP_PASSWORD, the host and
 * port beside them, the sender's phone number, OUTREACH_SITE_URL,
 * OUTREACH_SEND_ARMED, and daily_cap, sending_enabled,
 * from_name and from_address out of `outreach_settings`. The cap is the day's
 * rather than the run's, and the schedule spreads it across the window, so a
 * run takes the part of it that is due and stops at what one invocation can
 * deliver.
 *
 * What it writes: an `outreach_messages` row per prospect, always before the
 * transport is reached, so a crash costs a message that reads as written and
 * never arrived rather than a second copy to somebody who already had one. A
 * prospect moves to 'queued' the moment its message exists and the transport
 * has not answered, to 'contacted' when it has, and back to the stage its own
 * kind waits at when the send failed, which is what puts it in the queue for
 * the next run.
 *
 * It writes nothing to `subscribers`, and must not. Receiving a cold message
 * is not asking for a newsletter, and a mailing list built out of the
 * addresses this job found is a list nobody on it agreed to be on. This job
 * used to write one such row per delivered message; it does not.
 * `public.suppression` still sits across both systems, keyed on the address
 * and outliving every row either holds, so a business that says stop to one is
 * off both.
 *
 * Each of those writes is read for its error and a failed one stops the run.
 * The pair after a delivered message is the reason: a status that does not
 * land leaves the row at 'drafted' and the prospect at 'queued', which is a
 * message the queue offers again an hour later and a stranger who receives the
 * same cold email twice.
 *
 * What stops it: either switch being off stops the transport but not the
 * drafting. The day's cap stops the drafting too, and so does an empty queue.
 * Missing mail credentials stop an armed run outright rather than quietly
 * leaving messages unsent. A mailbox that is resting after Gmail refused it, or
 * that has carried its day's worth across every sender, stops a run that would
 * send before it drafts anything, and a refusal of the mailbox partway through
 * stops the run at that letter; see lib/utils/outreach/sending/MailboxUtility.js.
 */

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

// The second switch, and the one the console cannot reach. Anything other than
// the exact word leaves sending closed, so a half-set variable is off.
const ARMED = process.env.OUTREACH_SEND_ARMED === 'true'

// The number every message signs off with. The environment moves it without a
// deploy and cannot empty it: a message that reaches a stranger and offers no
// way to reach a person is the one message this pipeline must not send, so an
// unset variable falls back to the studio's own number rather than to nothing.
const REPLY_PHONE = process.env.OUTREACH_REPLY_PHONE || BIO_PHONE

/**
 * The widest and narrowest wait between two sends, which is what keeps a run
 * from arriving as a burst. A run of first letters is spaced between the two by
 * how many it carries; a reminder always waits the widest.
 */
const SPACING_MAX_MS = 20_000
const SPACING_MIN_MS = 3_000
const SEND_TIMEOUT_MS = 20_000

/**
 * The stretch of a run its first letters are spread across, and what one
 * delivery takes on an ordinary day.
 *
 * The stretch stops short of the run's budget so the reminders after it still
 * have time. The delivery figure is the SMTP handoff and the writes either side
 * of it as they run in production, a few seconds, and it is only used to space
 * letters evenly: the deadline check below asks the worst case, not this.
 */
const FIRST_LETTERS_SPAN_MS = 200_000
const DELIVERY_MS = 4_000

/**
 * The wait after each first letter of a run that carries `count` of them.
 *
 * A run carrying a few is spaced as widely as it ever is. A run carrying more,
 * because the cap is higher or a missed run left a backlog, closes the gaps so
 * the whole of what is due fits inside the run rather than being left for the
 * next one, down to the floor.
 *
 * @param {number} count Letters this run is about to send.
 * @returns {number} Milliseconds.
 */
export function spacingFor(count) {
  if (count <= 1) return SPACING_MAX_MS
  const even = Math.floor(FIRST_LETTERS_SPAN_MS / count) - DELIVERY_MS
  return Math.min(SPACING_MAX_MS, Math.max(SPACING_MIN_MS, even))
}

/**
 * How long a capture is given before the run stops holding a socket open for it.
 *
 * The whole warm answers to this, not each of its attempts: the service is
 * asked again when it replies with its holding image, and three of those plus
 * the pauses between them is far more than a message's turn can afford out of a
 * five minute invocation that also spaces its sends up to twenty seconds apart. This
 * figure is one of the four SEND_PER_RUN_MAX is derived from.
 */
const SHOT_WARM_MS = 25_000

/**
 * What the write recording a delivered message gets before the run gives up.
 *
 * Both bounds hold at once and the tighter one wins, because attempts alone
 * say nothing about how long they take. A full run already spends most of its
 * five minutes on the spacing between sends and the captures before them, so
 * the ceiling here is in wall clock and is small enough that a full run cannot
 * be pushed past its own budget by it.
 *
 * The cost is paid once per run rather than once per message. A write that
 * cannot land after all of this throws, and the throw ends the run, so no
 * second message ever reaches these attempts.
 */
const STATUS_ATTEMPTS = 3
const STATUS_WINDOW_MS = 2_000
/** The first pause between attempts, doubled for each one after it. */
const STATUS_BACKOFF_MS = 200

export const config = { maxDuration: 300 }

/**
 * How much of the invocation the two sending loops may spend between them.
 *
 * A run does two things that take real time: it sends the first letters the
 * schedule says are due, and then it sends the reminders that have come round.
 * Each was bounded by a count of its own, and two counts cannot see each
 * other: a full allowance of first letters followed by a full allowance of
 * reminders is more than the five minutes the platform gives, and the run that
 * results is killed partway with claims on rows nobody released.
 *
 * So the count bounds what a loop may do and this bounds what the invocation
 * may spend, and a loop stops at whichever comes first. The reserve below the
 * five minutes is for the reads at the top of the run and the writes at the
 * bottom, which is where the run records what it did.
 */
const RUN_BUDGET_MS = 250_000
/**
 * What one message needs before it is worth beginning.
 *
 * A loop asks whether the budget has this much left rather than whether it has
 * any left at all, because a message begun with ten seconds to go is a message
 * the platform interrupts somewhere inside the transport. Both figures are the
 * worst case: the address check is two resolver tries at four seconds, and
 * every send is a timeout and the spacing that follows it. A first letter's
 * spacing depends on the run, so its figure is asked with that spacing.
 */
const firstLetterNeedsMs = spacing => 8_000 + SEND_TIMEOUT_MS + spacing
const FOLLOW_UP_NEEDS_MS = SEND_TIMEOUT_MS + SPACING_MAX_MS

/**
 * Where a prospect's own unsubscribe link points.
 *
 * The token is the whole credential, so the link works from any client, any
 * device and no session. The same URL is the `List-Unsubscribe` header, which
 * is what lets a mailbox provider offer its own one-click control beside the
 * sender's name.
 *
 * @param {string} token The prospect's `unsub_token`.
 * @param {string} [origin] The host of the address the letter leaves from, so
 *   the way off the list stands on the domain the letter came from.
 * @returns {string} The absolute URL, or an empty string where the row carries
 *   no token yet.
 */
export function unsubscribeUrl(token, origin = OUTREACH_ORIGIN) {
  return token ? `${origin}/api/outreach/unsubscribe?token=${encodeURIComponent(token)}` : ''
}

/**
 * The message one prospect gets, laid out and in plain text.
 *
 * Both halves come from one content object, so the figure, the client sites
 * and the way off the list are written once and rendered twice. A client
 * showing either half shows the same message.
 *
 * @param {object} prospect Row from `outreach_prospects`.
 * @param {string|null} [shot] The stored capture of the business's own page.
 * @param {string|null} [track] The token this message is recognised by from
 *   outside, which its images and its links carry.
 * @param {object|null} [variant] The variant to open with. The sender picks
 *   one with a roll and passes it; left out, the first live variant that fits
 *   is taken, which is what a preview and a check want.
 * @param {{prior?: {subject: string}|null, at?: Date}} [context] What a letter
 *   after the first is handed: the first letter it follows, so it can thread
 *   under it. The client work the message shows is added here, so a letter
 *   that points at it says the same thing the pictures under it show. `at` is
 *   the moment the letter is written for, which is what its greeting reads the
 *   half of the day off; a caller that names none is writing for now. `origin`
 *   is the host of the address it leaves from, which its links stand on; a
 *   caller that names none writes from the first address.
 * @returns {{ subject: string, text: string, html: string, variant: string }}
 *   The message, and the id of the variant it was written under.
 * @throws {Error} When no variant fits the prospect, since a message with no
 *   opener is not a message.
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

  // The two the wider area is named by. A prospect in one of them gets the plain
  // surrounding-area phrasing, since naming their own town twice reads as a
  // template filling itself in.
  const ANCHOR_TOWNS = ['baytown', 'houston']

  /**
   * How the service area is put to one prospect.
   *
   * Their own town leads, because that is the part a reader checks first, and the
   * wider area follows so the offer does not read as stopping at the town line.
   */
  function serviceArea(town) {
    if (!town) return 'around Baytown, Houston and the rest of Southeast Texas'
    if (ANCHOR_TOWNS.includes(town.toLowerCase())) return `in ${town} and the surrounding area`
    return `in ${town} and across the Baytown and Houston area`
  }
  const where = serviceArea(prospect.town)
  const work = workFor(prospect)
  const origin = context.origin ?? OUTREACH_ORIGIN
  // What a letter is given to write with. The number is here because the cold
  // letter hopes to be rung rather than replied to, and the portfolio is here
  // for the paused families alone: the letter that sends offers one address,
  // under the sign-off, and no second door into a gallery of work.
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

  // A plain letter is its paragraphs and nothing else, rendered bare. It is
  // the one letter greeted by name, since a typed note to a person opens with
  // their name where the address gave one, and with nothing where it did not.
  if (opener.plain) {
    const message = {
      subject: opener.subject,
      greeting: firstNameOf(prospect.email),
      // The half of the day the greeting says, fixed when the letter is
      // written. A draft the queue holds past noon is written again before it
      // goes, so the word and the hour it lands in never disagree.
      at: context.at ?? new Date(),
      paragraphs: opener.paragraphs,
      track,
      origin,
      // The studio's own signature goes under the letter, and the studio's own
      // address is what it links to. It is a place to look rather than an
      // invitation, the way a number on a business card is. The unsubscribe
      // line rides along unless the letter is registered without it; the
      // List-Unsubscribe header `deliver` adds goes either way.
      contact: {
        unsubscribe: variant.unsubscribeLink === false ? null : contact.unsubscribe,
        site: homeUrl(track),
      },
      // A letter registered unstyled goes out in the reader's own client's
      // type, on no ground of the studio's.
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
    // A business name in the salutation reads as a mail merge, because that is
    // the only place a name appears in that position. The business is named in
    // the sentence beneath it instead, where a person would put it.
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

/**
 * The mail server the message goes through, built once per login per function
 * instance. A sender that is a mailbox of its own logs in as itself; every
 * other letter goes under the studio's login. See
 * lib/utils/outreach/sending/SenderUtility.js.
 */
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
 * Every address a cold letter may leave from, with its room for the day; see
 * lib/utils/outreach/sending/SenderUtility.js.
 *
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
 * One letter delivered to the studio's own inbox, as it would go.
 *
 * A proof is the message the composer wrote, handed to the same mail server
 * the sender uses, so what arrives is what a business would get, pictures and
 * all. It carries no unsubscribe header, because it is on no list, and it
 * writes nothing: a proof is not a relationship with anyone.
 *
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
  // A proof from an address on the roster goes the way that address sends.
  const sent = await transport(on?.login ?? null, Boolean(on?.relay)).sendMail({
    from,
    to,
    subject,
    text,
    html,
  })
  return field(sent?.messageId, 500)
}

/**
 * A letter for a prospect, as the columns of the message row that carries it.
 *
 * The token is minted here rather than taken from a stored row, because the
 * message quotes it in its own images and its own links and is therefore
 * written before the row it belongs to exists. Both halves carry the one the
 * row is then filed under.
 */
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
    // The chain this letter went out on, and how it reached somebody. Both are
    // written rather than worked out later: the recap used to decide a chain by
    // looking for a word in the variant id, which is wrong in both directions
    // the moment a chain is added.
    chain: variant.chain,
    channel: variant.channel,
    // Which letter of the chain this is, once the column is there to say.
    ...(chain.ready ? { step: chain.step ?? 1 } : {}),
  }
}

/**
 * The drafted row for a prospect, written before anything is handed anywhere.
 *
 * The variant goes on the message row, and then on the prospect if the
 * prospect does not hold one yet. Writing the draft is the moment a business
 * is given its message, and the row is what a later run reads before it
 * chooses, so the two say the same id from the moment either exists. The
 * prospect's write names a row still holding nothing, which is what keeps a
 * run that read the row before another wrote it from overturning the first.
 */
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

/**
 * The letter a business keeps, written on its row once. The first letter is
 * the one it keeps; a follow-up stamps nothing.
 *
 * The write names the row as this run read it - holding nothing, or holding
 * the letter this run is overturning - which is what keeps a run that read the
 * row before another wrote it from taking back the first one's answer.
 *
 * A stamp is overturned one way only, and `pickVariant` is where it is
 * decided: the letter on the row belongs to a family with nothing live left,
 * so the business was drawn again and the message actually going out carries
 * another id. Leaving the old one on the row would have the results counting
 * one letter and the follow-up opening in another's family.
 */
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

/**
 * A draft written before the letters existed, written again under one.
 *
 * The row keeps its id and its place in the queue. Its words, its letter and
 * its token change, since the message quotes the token in its own images and
 * links and a message drafted again is a new message under the old row. Only
 * a row still at 'drafted' is written: one that left in the meantime is a
 * message that went, and goes on the record as it went.
 */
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

/**
 * A business held out, recorded where its draft would have been written.
 *
 * The holdout goes on the prospect under its own id, the way a variant does,
 * so the queue leaves the business alone from here on and the results count
 * it against its segment. No message row is written: there is no message, and
 * a row saying so would be a message that was never sent. The write names a
 * row still holding nothing, for the same reason the draft's does.
 */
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
 * One message, handed to the mail server, answering with what it was given as
 * an id.
 *
 * Both halves go with it, which is what makes the mail multipart: a client
 * that renders the layout takes the HTML and one that does not falls back to
 * the same content as text. A row drafted before the HTML column existed
 * carries text alone and still sends.
 *
 * The two `List-Unsubscribe` headers are RFC 8058's one-click contract: the
 * URL accepts a POST, and the `Post` header is what tells the mailbox provider
 * it may send one without asking the reader to visit a page. A row whose
 * prospect predates the token column carries neither, since a header pointing
 * at a link that cannot work is worse than no header.
 *
 * The recipient is verified here, in front of the transport, rather than at the
 * point that chose it. A guessed address costs a hard bounce against the domain
 * the newsletter and the client mail also leave from, so the check has to hold
 * for every route to the mail server there will ever be, including one written
 * by somebody who did not know to call it. The queue runs the same check first,
 * so by the time a message reaches this the answer is already in the process
 * cache and costs nothing.
 *
 * The mailbox is asked here for the same reason. Every cold letter leaves from
 * the one Gmail mailbox, and Gmail judges it by everything it carries, so a
 * mailbox Gmail has refused, or one that has carried its day's worth, turns the
 * letter away before the transport is touched, whichever sender is asking. A
 * refusal of the mailbox itself rests it on the way out, so the next letter
 * from any sender is turned away here rather than offered to a server that has
 * already said no. See lib/utils/outreach/sending/MailboxUtility.js.
 *
 * @param {object} db A service-role client, which holds the domain cache.
 * @param {() => object} [transport] The mail client, built once per instance.
 * @throws {Undeliverable} Before the transport is touched, when the address fails.
 * @throws {MailboxClosed} Before the transport is touched, when the mailbox is
 *   resting or full.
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
      // A follow-up names the message it follows, which is what a mail client
      // reads to keep the two in one thread.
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
    // A mailbox of its own refusing says nothing about the studio's, so only a
    // refusal under the studio's login rests it and stops the run. The refused
    // mailbox is shut for the rest of this run instead, and the letter fails
    // in words the run reads as about this one letter, so the others go on.
    if (studioSender(from)) {
      await restIfRefused(db, cause)
      throw cause
    }
    const refusal = mailboxRefusalOf(cause)
    if (!refusal) throw cause
    from.today = from.daily ?? from.today
    throw new Error(`${from.address} was refused by Gmail (${refusal.kind}), shut for this run`)
  }
  if (studioSender(from)) noteCarried(db)
  return field(sent?.messageId, 500)
}

/**
 * Records a message the transport has already accepted, taken again if it fails.
 *
 * This one write is retried and the others around it are not, because this is
 * the only one whose loss cannot be repaired later. A status that does not land
 * leaves the row at 'drafted' with its prospect at 'queued', and `queueFor`
 * hands that pair back an hour on, which sends the same cold message to the
 * same business twice. The stage write after it has no such hazard: a prospect
 * left at 'queued' beside a message reading 'sent' is the exact shape the
 * repair pass at the top of a run looks for, and it is never re-queued in the
 * meantime, since a claim is only released for a message still at 'drafted'.
 *
 * Retrying is safe here for a reason that is narrower than replay. The update
 * names one row by its key and writes fixed values into it, so the second
 * attempt asks for precisely what the first asked for; a write that turns out
 * to have landed after all is asked to land again and nothing moves.
 *
 * A run whose writes are all failing still fails. The attempts narrow the
 * window in which a delivered message can be left looking undelivered; they do
 * not make the run's own report of what happened optional.
 *
 * @param {object} db A service-role client.
 * @param {object} message The row the transport was handed.
 * @param {string|null} providerId What the mail server called it.
 * @param {string} at The moment it left.
 * @throws {Error} When every attempt inside the window is refused.
 */
// A cold message puts nobody on the mailing list. Receiving one is not asking
// for another, and a list built out of the people who never answered is a list
// nobody on it agreed to. The send job used to write a `subscribers` row for
// every address it wrote to; it does not, and nothing here may. The only ways
// onto that list are the sign-up form, which confirms, and the console, which
// is a person adding a client by hand.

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

    // The pause is only taken when there is both an attempt left to spend it on
    // and room inside the window to finish it.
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
 * Asks the screenshot service for a prospect's page before the message quoting
 * it can be opened.
 *
 * The service renders a URL on the first request for it and answers that
 * request with a holding image carrying its own logo, so a reader opening a
 * message nobody had asked ahead of would find the service where their page
 * belongs. Asking here puts the render behind the message instead.
 *
 * It is waited on, since the draft quoting it is written straight afterwards,
 * and it is waited on for no longer than SHOT_WARM_MS. Past that the run stops
 * holding the socket open and writes the message without a capture, which costs
 * little: the message states every fact in text and names the business in the
 * alt. A render that never answers would cost the rest of the run's queue.
 *
 * A letter that shows no capture is not waited on at all. `compose` renders a
 * plain letter from its paragraphs and never reaches the laid-out half that
 * places a picture, so a capture taken for one is a render nobody sees and
 * SHOT_WARM_MS of an invocation spent holding a socket open for it. That is
 * the whole of what the letter that sends is, which is why the wait is asked
 * about per letter rather than assumed: a paused family switched back on wants
 * its capture, and gets it.
 *
 * @param {object} prospect Row from `outreach_prospects`.
 * @param {object|null} [letter] The letter about to be written, where one has
 *   been settled. A held draft settles it already and needs no capture.
 */
async function warmShot(db, prospect, letter = null) {
  // A letter that renders no picture has nothing to take one for.
  if (!letter || letter.plain) return null
  // The listing of a business with no site of its own points at a platform,
  // and the opener it gets shows no capture, so there is nothing to take.
  if (prospect.site_kind === 'social' || !prospect.website) return null
  return ensureShot(db, prospect, { budgetMs: SHOT_WARM_MS })
}

/**
 * Files what a check found about a prospect's address.
 *
 * The verdict, its reason and the moment it was taken go on the row of every
 * prospect a check refused, so a business the pipeline never wrote to carries
 * the account of why on itself. Only a settled refusal moves the stage: a
 * resolver that did not answer says nothing about the domain, so the prospect
 * stays where it was waiting and is asked about again on the next run.
 *
 * The row is never removed. An address refused because its domain does not
 * resolve today is one a later check can take again, and a business dropped
 * from the table could not be.
 *
 * A database still on the schema before these columns keeps the refusal and
 * loses only the record of it. The guard is the check, not the write behind it,
 * so a deployment that reaches the project ahead of its migration sends
 * nothing it should not; it says less about why until the migration lands.
 *
 * @param {object} db A service-role client.
 * @param {object} prospect Row from `outreach_prospects`.
 * @param {{verdict: string, reason: string|null}} check
 * @param {string} [waitsAt] Where an unsettled prospect belongs, when it has
 *   already been claimed and cannot be left where it stands.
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
  // The moment both loops stop at. Opened before the reads, so the time they
  // take is spent out of the same budget the sending is.
  const endsAt = Date.now() + RUN_BUDGET_MS
  const armed = Boolean(settings.sending_enabled) && ARMED
  if (armed && (!SMTP_USER || !SMTP_PASSWORD)) {
    throw new Error('sending is armed but OUTREACH_SMTP_USER or OUTREACH_SMTP_PASSWORD is not set')
  }

  // Outside the window a run still composes and stores its drafts, so the text
  // is ready to read and goes out on the next run inside it. Nothing is lost by
  // running at midnight; it simply does not deliver.
  //
  // A catch-up that is open moves the window's opening forward and lifts the
  // run's limits for the letters a refusing mailbox held back; see
  // lib/services/outreach/sending/CatchUpService.js. `held` is read on the catch-up's whole
  // day, so the letters it sent stay out of that day's cap; `backlog` is the
  // same reading while the catch-up is open, which is what lifts the limits.
  const catchUp = catchUpOf(settings, new Date())
  const window = sendWindow(new Date(), catchUp)
  const sending = armed && window.open

  // A run that would reach the transport asks the mailbox first. A mailbox
  // Gmail has rested, or one that has carried its day's worth, is left alone:
  // nothing is drafted for it and nothing is offered to it, and the businesses
  // in the queue keep their places for the run after it opens. A run that is
  // only drafting has no use for the mailbox and does not ask.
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

  // The registry as the console has set it, read once for the run. A variant
  // paused in the console stops being chosen on the next run and not before,
  // and a business already holding it keeps it either way.
  const stored = await variantSettings(db)
  const variants = withSettings(VARIANTS, stored)

  // Whether the chain's columns are in the database yet. Until they are, the
  // run sends first letters alone and records no step, and the chain waits
  // for the migration rather than stopping the run over it.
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
  // Follow-ups only ever go out, never wait as drafts, so a run that is not
  // sending has none to do. They are outside the cap and the ramp: what bounds
  // them is what is due and what one invocation has time for. A catch-up the
  // mail server refused during the first letters sends nothing further, and
  // nor does a run whose first letters found the mailbox refused or closed.
  const later =
    sending && ready && !first.stoppedBy && !first.mailboxClosed
      ? await followUps({ db, settings, counts, variants, endsAt, backlog, catchUp })
      : { followed: 0, closed: 0, deferred: 0 }

  // The first refusal ends the catch-up for every sender, not just this run,
  // so the next run and the other senders go back to the normal pace rather
  // than each knocking on a mailbox that has started refusing again.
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
 * The stretch of time a letter was written for, as the date and the half of
 * the day in Texas.
 *
 * A draft carries the words the composer produced at the moment it was drafted,
 * and two things go out of date between then and the run that sends it. The
 * greeting names the half of the day, so a draft held past noon greets the
 * wrong one. The letter itself is edited from time to time, so a draft held
 * overnight carries copy the studio has since stopped using - and that one is
 * silent, because nothing about an old letter reads as wrong on its own.
 *
 * Both are the same question asked once: was this written in the stretch of
 * time it is going out in. The date catches the copy and the half catches the
 * greeting, and a draft written in the same half of the same day is the only
 * one that needs neither.
 *
 * @param {Date} at
 * @returns {string} A key two moments share only inside one half of one day.
 */
const writtenFor = at => `${localDay(at).date}:${partOfDay(at)}`

/**
 * The first letters a run owes: the day's cap spread across the window, sent
 * to the businesses at the head of the queue.
 */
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
  // The day's cap is spread across the window rather than sent on the first run
  // that finds it. Each invocation asks how many should have gone by now and
  // sends only the difference, so a missed run catches up on the next and two
  // runs a minute apart do not both send. Three bounds hold at once: the cap
  // bounds the day, the schedule bounds this moment within it, and
  // SEND_PER_RUN_MAX bounds what this invocation can finish before the platform
  // stops it. A backlog longer than the last of them is left for the next run.
  //
  // A catch-up's held letters are the exception to all three. They are counted
  // out of the day's figure, so they do not spend the cap the day's own letters
  // are paced by, and while the catch-up is open they go ahead of the
  // allowance, bounded only by the run's budget and the spacing.
  //
  // The day's cap is also no more than the addresses can carry between them:
  // each has a day of its own, warming up or resting on its bounces, and what
  // they have left is the most this day can still send; see
  // lib/utils/outreach/sending/SenderUtility.js.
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
  // Addresses this pipeline has already written to, whatever row carried the
  // letter. Two listings of one business share a mailbox and neither row knows
  // about the other, so without this the second is a first letter to somebody
  // who has already had one.
  const alreadyWritten = await writtenTo(db, addresses)
  const messages = await existingMessages(
    db,
    rows.map(row => row.id)
  )

  // A claim left behind by a run that never came back, put where the state of
  // its message says it belongs. A message that came back 'sent' is a delivery
  // that landed and a stage write that did not, so the row is finished. A
  // prospect with no live message had one end in failure, so it goes back to
  // where its own kind waits and is drafted again. The local stage moves with
  // the write, which is what lets the queue below act on the repair in the
  // same run.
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

  // Only the lawsuit chain starts here; every other business is
  // waiting on its draft, which is its first letter; see `coldChainOf`. The
  // repair above has already run over every row, since a stranded claim is put
  // right whichever chain its business is on.
  const queue = queueFor({
    candidates: rows.filter(row => coldChainOf(row)),
    held: suppressedHere,
    written: alreadyWritten,
    messages,
    sending,
  })

  // The held letters first, every one still in the queue, and then the day's
  // own allowance out of what is left. Outside a catch-up the first half is
  // empty and this is the queue's head, as it always was.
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
    // Businesses this run had the allowance for and not the minutes. They keep
    // their place at the head of the queue for the next one.
    postponed: 0,
    // Businesses left for the next day because no address had room for them.
    unsent: 0,
    // Held letters a catch-up carried, and what the mail server said when it
    // refused one, which ends the catch-up.
    caughtUp: 0,
    stoppedBy: null,
    // Why the mailbox turned the run away partway, where it did.
    mailboxClosed: null,
  }

  for (const [position, prospect] of run.entries()) {
    // The invocation's own budget, checked before anything is spent on this
    // business rather than after. A run that stops here leaves the rest of the
    // queue exactly as it found it, and the next run ten minutes later reads
    // the same order and carries on; a run the platform stops instead leaves
    // whatever it was holding claimed.
    if (sending && Date.now() + firstLetterNeedsMs(spacing) > endsAt) {
      tally.postponed += run.length - position
      break
    }
    // The mailbox is asked before anything is spent on this business too, so
    // one that has filled or been rested since the top of the run stops it
    // here, ahead of a draft and a claim, with the rest of the queue as it was.
    const closed = sending ? await mailboxClosedReason(db) : null
    if (closed) {
      tally.mailboxClosed = closed
      tally.postponed += run.length - position
      break
    }
    counts.examined += 1

    // Which message this business gets is settled before anything is spent on
    // it. A draft already written settled it when it was written, so nothing
    // is chosen for one. A business no live variant fits is left where it
    // stands, and the run sends one fewer than its allowance rather than
    // composing a message with nothing in it.
    // A draft written before the letters existed names none, and would go
    // out as the one opener the sender had then. A draft written under a
    // letter whose family has since been retired is the same fault a version
    // on: words nothing sends any more, sitting in the queue waiting to go.
    // Either is drafted again under a live letter, in place, so the row keeps
    // its id and the business is given a letter the way every other one is.
    //
    // A letter merely paused in the console is not stale. The draft stands and
    // goes as it was written, which is what keeps a switch flipped for an
    // afternoon from rewriting the words somebody read before they went.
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

    // A draft is the words the composer produced on the day it was drafted, and
    // the run that sends it may be a long way from that day. A draft held past
    // noon greets the wrong half of the day, which is the one line in the letter
    // a reader can tell a machine wrote. A draft held overnight is worse and
    // quieter: the letter is edited from time to time, and the queue goes on
    // sending the words it was drafted under until somebody reads one and
    // notices the studio talking about itself the way it stopped talking about
    // itself a week ago.
    //
    // So it is written again, under the letter it already names, on the run that
    // is about to send it, unless it was drafted in the stretch of time it is
    // going out in. A run that is not sending leaves it alone, since the moment
    // it is eventually read in is not one this run knows.
    const dated = Boolean(
      held &&
      !stale &&
      sending &&
      under?.plain &&
      writtenFor(new Date(held.created_at)) !== writtenFor(new Date())
    )

    // Verification comes before the capture and the draft, not just before the
    // transport. A dead address is dead whether or not the switches are open,
    // and drafting for one spends a screenshot and a composition on a message
    // that can never go anywhere. A run that refuses a prospect here sends
    // fewer than its allowance rather than reaching past it for a replacement,
    // and the next run's own arithmetic makes that up.
    const check = await checkAddress(db, prospect.email)
    if (check.verdict !== 'deliverable') {
      await markAddress(db, prospect, check)
      counts.changed += 1
      if (check.verdict === 'undeliverable') tally.refused += 1
      else tally.unsettled += 1
      continue
    }

    // A business drawn into the holdout is recorded and left. It passed the
    // same address check the businesses written to pass, so the two slices are
    // alike in everything but the message, which is what makes the floor a
    // floor. The run sends one fewer than its allowance, and the next run's
    // own arithmetic makes that up.
    if (variant?.holdout) {
      await hold(db, prospect, variant)
      counts.changed += 1
      tally.held += 1
      continue
    }

    // The capture is taken before the draft, because the draft is the HTML
    // that gets sent: a picture that arrives after it is written is a picture
    // no reader sees. Waiting here is waiting the run already does between
    // sends, and a capture that cannot be taken leaves the message without one
    // rather than with a frame that will not fill.
    // The address the letter leaves from. A draft keeps the one it was written
    // from while that address still has room; one whose address is resting or
    // full is written again from another, since its links name the first. A
    // business no address has room for waits for the next day, and so does
    // every one behind it. A run that only drafts writes from the first
    // address when none has room, and the run that sends it moves it.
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

    const shot = await warmShot(db, prospect, variant)
    // The letter a draft already in hand is written again under: a fresh pick
    // where the one it named has been retired, and the one it named where only
    // its greeting has gone out of date or its address has stopped sending.
    const rewriting = stale ? variant : dated || moved ? under : null
    const message = rewriting
      ? await redraft(db, held, prospect, from, shot, rewriting, { ready, step: 1 })
      : (held ?? (await draft(db, prospect, from, shot, variant, { ready, step: 1 })))

    if (!sending) {
      counts.changed += 1
      tally.drafted += 1
      continue
    }

    // The prospect leaves the queue before the transport is reached, so a run
    // that dies mid-send leaves it at 'queued' rather than back in line. The
    // stage it belongs at is worked out first, since a send that fails has to
    // put it back where its own kind waits.
    const home = homeStage(prospect)
    const claimed = await db
      .from('outreach_prospects')
      .update({ stage: 'queued' })
      .eq('id', prospect.id)
    if (claimed.error) throw new Error(claimed.error.message)

    // The catch covers the transport and nothing else. A bookkeeping write that
    // fails afterwards is a different fault from a message that did not leave,
    // and reading the first as the second is what would mark a delivered
    // message 'failed' and hand it back to the queue to be sent again.
    let providerId = null
    let refused = null
    try {
      providerId = await deliver(db, message, from, unsubscribeUrl(prospect.unsub_token))
    } catch (cause) {
      refused = cause
    }

    // A letter the mailbox turned away never reached the mail server, so it is
    // not a failed letter and is not filed as one. The draft stays at
    // 'drafted' and the prospect goes back to where its own kind waits, which
    // is the pair the queue already puts at its head once sending opens again:
    // the same words go out, under the same row, on the run after the mailbox
    // opens. The run stops here, since every letter behind this one would be
    // turned away for the same reason.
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
      // A refusal at the transport is the guard catching an address the queue
      // did not, so the row is filed by its verdict rather than sent back to
      // wait for the same answer. Anything else is a send that failed, and the
      // prospect returns to where its own kind waits.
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
        // A refusal of the mailbox itself ends the run's sending there, and
        // `deliver` has already rested it, so nothing behind this letter is
        // offered to a server that has just said no. In a catch-up any refusal
        // from the mail server does the same, rather than offering the same
        // mailbox the rest of the backlog.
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
      // `contacted_at` is the whole record that this business has been written
      // to, and the queue reads it to leave the business alone afterwards. It
      // is set for a message that actually left and for nothing else: a draft
      // nobody sent is not a relationship with anyone.
      // The first letter puts the business on the chain: one letter in, and
      // the next owed a few days on, where the columns exist to say so.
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

/** The moment the next letter of a chain is owed, counted from this one. */
const DAY_MS = 24 * 60 * 60 * 1000
/**
 * When the step after this one falls due, counted from the business's first
 * letter on the chain rather than from the letter that has just gone.
 *
 * Each chain states its own days, so this reads them rather than sharing one
 * figure between chains that used to. Counting from the first letter is what
 * keeps a step held back over a weekend from pushing every step behind it
 * later: a chain whose second letter went four days late still owes its third
 * on its own day, and a day that has already passed is owed at once rather
 * than skipped.
 *
 * @param {object} chain The manifest.
 * @param {number} step The step that has just gone.
 * @param {string|null} firstAt When the first letter went.
 * @param {Date} now
 * @returns {string|null} An ISO moment, or null where the chain has no step
 *   after this one.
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
 * The follow-ups owed right now, sent after the run's first letters.
 *
 * A business is owed one while it stands at 'contacted' with a due date that
 * has passed. Each is given the next step's letter, drawn by the shares set
 * for that step, threaded under the first letter it was sent, and delivered
 * the way a first letter is: the same address check in front of the transport,
 * the same record of the send, the same way off the list. Then the business
 * is moved one step on and owed the next letter a few days out, or owed
 * nothing more where no letter is registered for the step after.
 *
 * An address held off the list since, or a chain with nothing written for its
 * next step, ends here. A step whose letters are all paused waits: the chain
 * is not skipped a step because the console has one switched off. A send the
 * transport refuses is recorded as failed; a dead address is filed as one, and
 * anything else is asked again a day on rather than every quarter hour.
 *
 * Nothing here counts against the day's cap or the ramp, and one invocation
 * sends at most FOLLOW_UPS_PER_RUN of them, since they run after its first
 * letters inside the same time.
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

  // In a catch-up the chain is read whole, and the follow-ups the refusals held
  // back go first, outside FOLLOW_UPS_PER_RUN and spaced the way a run spaces a
  // backlog of first letters. The day's own follow-ups follow them at the
  // normal count. A held follow-up's due date was pushed a day on by each
  // failure, so the read reaches a day past the catch-up's opening to find them.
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
  // A follow-up leaves from the address the first letter did, so it threads
  // under it and a reply comes back to the same name. It is outside the day's
  // cap, so it is not held to the address's room either.
  const roster = await readRoster(db, settings)

  // The run walks the list in the order it is owed and stops once it has
  // handed FOLLOW_UPS_PER_RUN letters to the transport. A business the run
  // cannot write to now, because every letter at its step is switched off, is
  // stepped past rather than counted, so a paused step never spends the slots
  // the businesses behind it were owed.
  let handed = 0
  let handedOwn = 0
  for (const prospect of due) {
    const back = owedBack.has(prospect.id)
    if (!back && handedOwn >= FOLLOW_UPS_PER_RUN) break
    // The same budget the first letters spent from. Reminders run after them,
    // so this is usually what stops the loop on a busy day rather than the
    // count, and a business left here is still owed: its next_due_at is
    // untouched and the next run reads it at the head of the line.
    const gap = back ? backGap : SPACING_MAX_MS
    if (Date.now() + (back ? SEND_TIMEOUT_MS + gap : FOLLOW_UP_NEEDS_MS) > endsAt) break
    // Read off the row rather than trusted from the query, so a read that
    // answered with something else cannot put a business on the chain.
    if (prospect.stage !== 'contacted' || !prospect.next_due_at || !prospect.email) continue
    counts.examined += 1

    const address = String(prospect.email).toLowerCase()
    const step = (prospect.step ?? 1) + 1
    const segment = segmentOf(prospect)
    // The chain stays in the family of the first letter while that family
    // still sends, and goes on in whatever does once it has been retired, so a
    // business opened under a letter nobody sends any more is still written to.
    const family = familyAhead(prospect, variants, step)

    // A chain ends when nothing live is left for it at this step or beyond,
    // not merely when the code holds no words for the next step. Deferring a
    // business owed a letter no draw can produce would be a queue that quietly
    // holds people and reports nothing.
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

    // A step that reaches somebody by telephone goes in front of the desk
    // rather than to the mail server. Nothing is composed, nothing is handed
    // to a transport, and none of the day's sending, the address's room or the
    // mailbox's is spent on it - none of those is about a telephone. So it is
    // taken before the mailbox is asked about, and a closed mailbox does not
    // stop it.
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

    // The mailbox is asked before the follow-up is drafted, so a mailbox that
    // has filled or been rested since the top of the run stops the run here and
    // the business stays owed exactly as it was.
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
      // The day the first letter went is read by a letter that says how long
      // ago it was.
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

    // A follow-up the mailbox turned away never reached the mail server. A
    // follow-up is never left waiting as a draft - the next run writes the
    // business's letter afresh from its step and due date, which nothing here
    // has moved - so its draft is taken back rather than filed as failed, and
    // the run stops.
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
        // A refusal of the mailbox stops the run here, and so does any
        // refusal from the mail server in a catch-up.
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
    // The chain's own day for the step after this one, rather than one figure
    // shared between chains. `liveAhead` still decides whether there is
    // anything to wait for: a chain whose next step is switched off ends here.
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
