// Sends preview letters: POST {slug} sends one first letter; the scheduled GET sends follow-ups.
// A closed mailbox answers 503 and leaves no draft, so the routine retries later.

import { randomUUID } from 'node:crypto'
import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'
import { suppressed } from '../../lib/services/outreach/sending/QueueService.js'
import {
  CLOSES,
  OPENS,
  localDay,
  sendsOn,
} from '../../lib/utils/outreach/sending/ScheduleUtility.js'
import { catchUpOf, endCatchUp } from '../../lib/services/outreach/sending/CatchUpService.js'
import { Undeliverable } from '../../lib/utils/outreach/prospects/AddressUtility.js'
import {
  MailboxClosed,
  assertMailboxOpen,
  mailboxStopOf,
  readMailbox,
} from '../../lib/utils/outreach/sending/MailboxUtility.js'
import {
  PREVIEW_FIRST_DAYS,
  PREVIEW_FIRST_SENDER,
  PREVIEW_LIFETIME_DAYS,
  isPreviewFirst,
  previewFirstLetter,
  previewUrl,
} from '../../lib/utils/outreach/PreviewUtility.js'
import { proofNow } from '../../lib/services/outreach/ProofService.js'
import { preview as PREVIEW_CHAIN_MANIFEST } from '../../lib/constants/outreach/chains/ChainConstants.js'
import { LAWSUIT_SOURCE } from '../../lib/utils/outreach/prospects/LawsuitUtility.js'
import { SenderShut, deliver, markAddress, readRoster } from './send.js'
import {
  noteSent,
  pickSender,
  hasOwnSenders,
  senderFor,
  studioSender,
} from '../../lib/utils/outreach/sending/SenderUtility.js'

export const config = { maxDuration: 300 }

const ARMED = process.env.OUTREACH_SEND_ARMED === 'true'
const DAY_MS = 24 * 60 * 60 * 1000

const CLOSED = new Set(['replied', 'unsubscribed', 'bounced', 'undeliverable'])

const SITE_COLUMNS =
  'id, slug, name, prospect_id, letter, shot_url, message_id, sent_at, follow_up_due_at, follow_up_sent_at, follow_ups, expires_at'

async function prospectOf(db, id) {
  const { data, error } = await db
    .from('outreach_prospects')
    .select('id, name, email, phone, town, stage, source, replied_at, bounced_at, contacted_at')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

/** Returns why the business is barred, or null when it may be written to. */
async function barred(db, prospect) {
  if (!prospect?.email) return 'it has no address'
  if (prospect.replied_at) return 'it has replied'
  if (prospect.bounced_at || CLOSED.has(prospect.stage)) return `it is ${prospect.stage}`
  const held = await suppressed(db, [prospect.email.toLowerCase()])
  return held.size ? 'it is suppressed' : null
}

/**
 * `nth` -1 is the first letter; otherwise the follow-up number, threaded under the first.
 * The row is written before delivery, so a crash leaves a draft instead of a second copy.
 */
async function sendOne(db, settings, site, prospect, nth = -1, thread = null) {
  // Follow-ups reuse the thread's address so they thread under it.
  const roster = await readRoster(db, settings)
  const picked = thread
    ? (senderFor(roster.senders, thread.from_address) ?? roster.senders[0])
    : pickSender(roster.senders, prospect)
  if (!picked) {
    throw new MailboxClosed({ reason: 'no sending address has room left today' })
  }
  // Checked before the draft is written, so a refused letter leaves nothing behind.
  if (studioSender(picked)) await assertMailboxOpen(db)
  const from = { ...picked, name: PREVIEW_FIRST_SENDER }
  const track = randomUUID()
  const letter = previewFirstLetter(site, nth, {
    track,
    prior: thread,
    proof: await proofNow(),
    origin: from.origin,
    email: prospect.email,
    phone: prospect.phone,
  })
  const { data: message, error } = await db
    .from('outreach_messages')
    .insert({
      prospect_id: prospect.id,
      direction: 'outbound',
      status: 'drafted',
      subject: letter.subject,
      body_text: letter.text,
      body_html: letter.html,
      from_address: from.address,
      to_address: prospect.email,
      track_token: track,
      // nth -1 (the draft) is step 1; follow-ups 0-2 are steps 2-4.
      chain: PREVIEW_CHAIN_MANIFEST.id,
      channel: 'email',
      step: nth + 2,
    })
    .select('id, to_address, subject, body_text, body_html')
    .single()
  if (error) throw new Error(error.message)

  let providerId
  try {
    providerId = await deliver(db, message, from, null, undefined, {
      inReplyTo: thread?.provider_id ?? null,
    })
  } catch (cause) {
    // Deleted, not left 'drafted': the cold queue would read it as a reviewed draft.
    if (cause instanceof MailboxClosed) {
      await db.from('outreach_messages').delete().eq('id', message.id).eq('status', 'drafted')
      throw cause
    }
    // An address Gmail shut for the run has not failed this letter: the same words go from a later
    // run, so the draft comes down rather than being filed as a failed send.
    if (cause instanceof SenderShut) {
      await db.from('outreach_messages').delete().eq('id', message.id).eq('status', 'drafted')
      // A mail server refusal ends the catch-up for every sender.
      if (catchUpOf(settings).active) await endCatchUp(db, cause.message.slice(0, 300))
      throw cause
    }
    await db
      .from('outreach_messages')
      .update({ status: 'failed', error: String(cause?.message || cause).slice(0, 500) })
      .eq('id', message.id)
    // Filed so the same refused address is not retried every run.
    if (cause instanceof Undeliverable) await markAddress(db, prospect, cause)
    // A mail server refusal ends the catch-up for every sender.
    if (!(cause instanceof Undeliverable) && catchUpOf(settings).active) {
      await endCatchUp(db, String(cause?.message || cause).slice(0, 300))
    }
    throw cause
  }
  const at = new Date().toISOString()
  const marked = await db
    .from('outreach_messages')
    .update({ status: 'sent', sent_at: at, provider_id: providerId, error: null })
    .eq('id', message.id)
  if (marked.error) throw new Error(marked.error.message)
  if (!thread) noteSent(picked)
  return { id: message.id, at, subject: letter.subject, providerId }
}

/** Returns why the preview site is not live, or null when it serves its own page. */
async function siteMissing(slug) {
  const url = `${previewUrl(slug)}/`
  try {
    const answer = await fetch(url, {
      headers: { 'User-Agent': 'preview-letter-check' },
      signal: AbortSignal.timeout(20000),
    })
    const page = await answer.text()
    if (answer.ok && page.includes(`__SLUG__ = ${JSON.stringify(slug)}`)) return null
    return `${url} answered ${answer.status} without its preview`
  } catch (cause) {
    return `${url} did not answer: ${cause?.message || cause}`
  }
}

async function sendFirst(db, settings, slug, counts) {
  const { data: site, error } = await db
    .from('preview_sites')
    .select(SITE_COLUMNS)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!site) return { error: `no preview is filed as ${slug}` }
  if (site.sent_at) return { note: `${slug} was already sent on ${site.sent_at}` }
  if (!site.prospect_id) return { error: `${slug} names no prospect to write to` }

  const prospect = await prospectOf(db, site.prospect_id)
  counts.examined = 1
  const bar = await barred(db, prospect)
  if (bar) return { note: `${slug} was not sent: ${bar}` }

  // A business never switches chains, so only never-contacted businesses enter this one.
  if (prospect.source === LAWSUIT_SOURCE) {
    return { note: `${slug} was not sent: it is on the lawsuit chain` }
  }
  const before = await lettersSent(db, prospect.id)
  if (before) return { note: `${slug} was not sent: it is already on another chain` }
  if (!isPreviewFirst(site)) {
    return { note: `${slug} was not sent: its four letters are not written yet` }
  }
  const missing = await siteMissing(slug)
  if (missing) return { note: `${slug} was not sent: ${missing}` }

  let sent
  try {
    sent = await sendOne(db, settings, site, prospect)
  } catch (cause) {
    if (!(cause instanceof Undeliverable)) throw cause
    return { note: `${slug} was not sent: ${cause.message}` }
  }
  const after = days => new Date(Date.parse(sent.at) + days * DAY_MS).toISOString()
  const filed = await db
    .from('preview_sites')
    .update({
      message_id: sent.id,
      sent_at: sent.at,
      follow_up_due_at: after(PREVIEW_FIRST_DAYS[0]),
      follow_ups: 0,
      expires_at: after(PREVIEW_LIFETIME_DAYS),
      first_viewed_at: null,
      last_viewed_at: null,
      view_count: 0,
    })
    .eq('id', site.id)
  if (filed.error) throw new Error(filed.error.message)
  const moved = await db
    .from('outreach_prospects')
    .update({
      stage: 'contacted',
      contacted_at: prospect.contacted_at ?? sent.at,
      next_due_at: null,
      updated_at: sent.at,
    })
    .eq('id', prospect.id)
  if (moved.error) throw new Error(moved.error.message)
  counts.changed = 1
  return { note: `${slug} sent to ${prospect.email}`, message: sent.id }
}

async function lettersSent(db, prospectId) {
  const { count, error } = await db
    .from('outreach_messages')
    .select('id', { count: 'exact', head: true })
    .eq('prospect_id', prospectId)
    .eq('direction', 'outbound')
    .eq('status', 'sent')
  if (error) throw new Error(error.message)
  return count ?? 0
}

/** The last follow-up says the draft comes down, so the business is then suppressed. */
async function followUp(db, settings, site, prospect, counts) {
  const nth = site.follow_ups ?? 0
  if (nth >= PREVIEW_FIRST_DAYS.length) {
    await db.from('preview_sites').update({ follow_up_due_at: null }).eq('id', site.id)
    return `${site.slug} closed: every letter has gone`
  }
  const { data: first, error: read } = await db
    .from('outreach_messages')
    .select('subject, from_address, provider_id')
    .eq('id', site.message_id)
    .maybeSingle()
  if (read) throw new Error(read.message)
  const sent = await sendOne(db, settings, site, prospect, nth, first)
  const last = nth + 1 >= PREVIEW_FIRST_DAYS.length
  const filed = await db
    .from('preview_sites')
    .update({
      follow_up_message_id: sent.id,
      follow_up_sent_at: sent.at,
      follow_ups: nth + 1,
      follow_up_due_at: last
        ? null
        : new Date(Date.parse(site.sent_at) + PREVIEW_FIRST_DAYS[nth + 1] * DAY_MS).toISOString(),
    })
    .eq('id', site.id)
  if (filed.error) throw new Error(filed.error.message)
  counts.changed += 1
  if (!last) return `${site.slug} sent follow-up ${nth + 1}`
  const { error } = await db.from('suppression').upsert(
    {
      email: prospect.email.toLowerCase(),
      reason: 'manual',
      note: `Sent every draft preview letter about ${site.slug}`,
    },
    { onConflict: 'email', ignoreDuplicates: true }
  )
  if (error) throw new Error(error.message)
  return `${site.slug} sent its last letter`
}

async function followUps(db, settings, counts) {
  const { data: due, error } = await db
    .from('preview_sites')
    .select(SITE_COLUMNS)
    .not('message_id', 'is', null)
    .not('follow_up_due_at', 'is', null)
    .lte('follow_up_due_at', new Date().toISOString())
    .order('follow_up_due_at', { ascending: true })
    .limit(20)
  if (error) throw new Error(error.message)

  const done = []
  try {
    for (const site of due ?? []) {
      counts.examined += 1
      const prospect = await prospectOf(db, site.prospect_id)
      const bar = await barred(db, prospect)
      if (bar) {
        await db.from('preview_sites').update({ follow_up_due_at: null }).eq('id', site.id)
        done.push(`${site.slug} closed: ${bar}`)
        continue
      }
      // Previews sent before the chains were split have no letters left to send.
      if (!site.expires_at || !isPreviewFirst(site)) {
        await db.from('preview_sites').update({ follow_up_due_at: null }).eq('id', site.id)
        done.push(`${site.slug} closed: it is not on the draft preview chain`)
        continue
      }
      try {
        done.push(await followUp(db, settings, site, prospect, counts))
      } catch (cause) {
        if (!(cause instanceof Undeliverable)) throw cause
        // An unsettled lookup stays due for a later run; an outright refusal closes it.
        if (cause.verdict !== 'undeliverable') {
          done.push(`${site.slug} put off: ${cause.message}`)
          continue
        }
        await db.from('preview_sites').update({ follow_up_due_at: null }).eq('id', site.id)
        done.push(`${site.slug} closed: ${cause.message}`)
      }
    }
  } catch (cause) {
    // Every later letter would be refused too, so the rest stay due for the next run.
    const stop = stopOf(cause)
    if (!stop) throw cause
    return { ...resting(stop), note: [...done, `stopped: ${stop}`].join('; ') }
  }
  return { note: done.length ? done.join('; ') : 'no preview follow-up is due' }
}

// Small because each letter first checks its site is live.
const FIRST_BATCH = 10

async function firstLetters(db, settings, counts) {
  const { data: waiting, error } = await db
    .from('preview_sites')
    .select('slug')
    .is('sent_at', null)
    .not('prospect_id', 'is', null)
    .eq('channel', 'email')
    .order('created_at', { ascending: true })
    .limit(FIRST_BATCH)
  if (error) throw new Error(error.message)

  const done = []
  for (const { slug } of waiting ?? []) {
    const one = { examined: 0, changed: 0 }
    try {
      const answer = await sendFirst(db, settings, slug, one)
      done.push(answer.note || answer.error)
    } catch (cause) {
      const stop = stopOf(cause)
      if (!stop) throw cause
      done.push(`stopped: ${stop}`)
      return { done, stopped: stop }
    } finally {
      counts.examined += one.examined
      counts.changed += one.changed
    }
  }
  return { done, stopped: null }
}

function inHours(now = new Date()) {
  const { minutes } = localDay(now)
  return sendsOn(now) && minutes >= OPENS && minutes < CLOSES
}

/** 503 tells the routine to retry later instead of filing the preview as broken. */
const resting = reason => ({ status: 503, skipped: reason })

/**
 * Why this run rests, or null when the error is a fault of the job's own: the mailbox turned the
 * letter away, or Gmail shut the address it was going from. Both wait for a later run, so neither
 * belongs in the run's error column, where Job Watch reads it as a broken job.
 */
const stopOf = cause => (cause instanceof SenderShut ? cause.message : mailboxStopOf(cause))

function slugOf(request) {
  const slug = String(request.body?.slug ?? '')
    .trim()
    .toLowerCase()
  return /^[a-z0-9-]{2,63}$/.test(slug) ? slug : null
}

/** POST sends the named preview's first letter; GET sends unsent first letters and due follow-ups. */
export async function work({ db, settings, counts, request }) {
  if (!settings.sending_enabled || !ARMED) {
    return { note: 'sending is switched off, so this run sent no preview letter' }
  }
  if (!sendsOn(new Date())) {
    return { note: 'it is the weekend in Texas, so this run sent no preview letter' }
  }
  // While the studio mailbox rests, first letters may still leave from addresses of their own.
  const mailbox = await readMailbox(db, new Date(), settings)
  const ownRoom = mailbox.resting && hasOwnSenders()
  if (!mailbox.open && !(request.method === 'POST' && ownRoom) && !(inHours() && ownRoom)) {
    const reason = `the mailbox is closed: ${mailbox.reason}`
    return { ...resting(reason), note: `No preview letter was sent: ${reason}` }
  }
  if (request.method === 'POST') {
    const slug = slugOf(request)
    try {
      return await sendFirst(db, settings, slug, counts)
    } catch (cause) {
      const stop = stopOf(cause)
      if (!stop) throw cause
      return { ...resting(stop), note: `${slug} was not sent: ${stop}` }
    }
  }
  // First letters go before follow-ups: those businesses have heard nothing yet.
  let first = { done: [], stopped: null }
  if (inHours()) {
    first = await firstLetters(db, settings, counts)
    if (first.stopped) {
      return { ...resting(first.stopped), note: first.done.join('; ') }
    }
  }
  if (!mailbox.open) {
    const reason = `the mailbox is closed: ${mailbox.reason}`
    return { note: [...first.done, `no follow-up was sent: ${reason}`].join('; ') }
  }
  const later = await followUps(db, settings, counts)
  return { ...later, note: [...first.done, later.note].filter(Boolean).join('; ') }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({
    request,
    response,
    job: 'previews',
    work: context => work({ ...context, request }),
  })
}
