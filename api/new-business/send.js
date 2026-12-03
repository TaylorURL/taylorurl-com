/**
 * Cron job: emails new businesses that have an address, through outreach's mailbox, hours and
 * send switch. Skips suppressed addresses and anyone outreach already wrote to; newest first.
 */

import { sender, deliver } from '../outreach/send.js'
import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { readAll } from '../../lib/services/db/RowService.js'
import { Undeliverable, checkAddress } from '../../lib/utils/outreach/prospects/AddressUtility.js'
import { catchUpOf, endCatchUp } from '../../lib/services/outreach/sending/CatchUpService.js'
import {
  MAILBOX_COLUMNS,
  MailboxClosed,
  mailboxClosedReason,
  mailboxStopOf,
  readMailbox,
} from '../../lib/utils/outreach/sending/MailboxUtility.js'
import { dayStartsAt } from '../../lib/utils/outreach/sending/ScheduleUtility.js'
import {
  sendWindow,
  suppressed,
  writtenTo,
} from '../../lib/services/outreach/sending/QueueService.js'
import { composeFor } from '../../lib/utils/new-business/NewBusinessEmailUtility.js'
import { contactedRow, mirror, stopMirror } from '../../lib/services/new-business/MirrorService.js'
import { runNewBusinessJob } from '../../lib/services/new-business/NewBusinessRuntimeService.js'

export const config = { maxDuration: 300 }

// Small so the daily cap is spread across the day's runs.
export const SEND_PER_RUN = 3

const SPACING_MS = 20_000

// Only a catch-up backlog gets near these; a normal three-letter run never does.
const RUN_BUDGET_MS = 250_000
const LETTER_NEEDS_MS = SPACING_MS + 20_000

// Every send attempted while the mailbox was refusing, so each is a letter still owed.
async function heldLeads(db, catchUp) {
  const { rows } = await readAll(() =>
    db
      .from('new_business_messages')
      .select('lead_id', { count: 'exact' })
      .gte('created_at', catchUp.heldSince)
      .lt('created_at', catchUp.from)
      .order('id')
  )
  return new Set(rows.map(row => row.lead_id).filter(Boolean))
}

const ARMED = process.env.OUTREACH_SEND_ARMED === 'true'

async function sentToday(db, now, except = null) {
  if (except?.size) {
    const { rows } = await readAll(() =>
      db
        .from('new_business_messages')
        .select('lead_id', { count: 'exact' })
        .eq('status', 'sent')
        .gte('sent_at', dayStartsAt(now))
        .order('id')
    )
    return rows.filter(row => !except.has(row.lead_id)).length
  }
  const { count, error } = await db
    .from('new_business_messages')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'sent')
    .gte('sent_at', dayStartsAt(now))
  if (error) throw new Error(error.message)
  return count ?? 0
}

async function writtenHere(db, emails) {
  if (!emails.length) return new Set()
  const { data, error } = await db
    .from('new_business_messages')
    .select('to_address')
    .eq('status', 'sent')
    .in('to_address', emails)
  if (error) throw new Error(error.message)
  return new Set(data.map(row => String(row.to_address).toLowerCase()))
}

async function outreachSettings(db) {
  const { data, error } = await db
    .from('outreach_settings')
    .select(
      `from_address, from_name, catch_up_from, catch_up_until, catch_up_held_since, ${MAILBOX_COLUMNS}`
    )
    .eq('id', 1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ?? {}
}

async function setStage(db, id, stage, extra = {}) {
  const at = new Date().toISOString()
  const { error } = await db
    .from('new_business_leads')
    .update({ stage, updated_at: at, ...extra })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function work({
  db,
  settings,
  counts,
  now = new Date(),
  transport,
  wait = ms => new Promise(done => setTimeout(done, ms)),
}) {
  if (!settings.sending_enabled) return { skipped: 'sending is switched off' }
  if (!ARMED) return { skipped: 'OUTREACH_SEND_ARMED is not on for this deployment' }

  // This pipeline shares outreach's mailbox, so its held letters go out in the same
  // catch-up, ahead of today's and outside the cap.
  const studio = await outreachSettings(db)
  const catchUp = catchUpOf(studio, now)
  const window = sendWindow(now, catchUp)
  if (!window.open) return { skipped: window.reason }

  // While the mailbox is resting or at its daily limit, nothing is sent or changed.
  const mailbox = await readMailbox(db, now, studio)
  if (!mailbox.open) return { skipped: `the mailbox is closed: ${mailbox.reason}` }

  const heldBack = catchUp.today ? await heldLeads(db, catchUp) : null
  const backlog = catchUp.active ? heldBack : null
  const startedAt = Date.now()

  const already = await sentToday(db, now, heldBack)
  const room = Math.min(SEND_PER_RUN, Math.max(0, Number(settings.daily_cap) - already))

  let owedBack = []
  if (backlog?.size) {
    const back = await db
      .from('new_business_leads')
      .select('*')
      .eq('stage', 'emailable')
      .not('email', 'is', null)
      .in('id', [...backlog].slice(0, 100))
      .order('formed_on', { ascending: false })
    if (back.error) throw new Error(back.error.message)
    owedBack = back.data ?? []
  }
  if (!room && !owedBack.length) {
    return { skipped: `the day's cap of ${settings.daily_cap} is reached` }
  }

  const { data: fresh, error } = room
    ? await db
        .from('new_business_leads')
        .select('*')
        .eq('stage', 'emailable')
        .not('email', 'is', null)
        .order('formed_on', { ascending: false })
        .limit(room * 5)
    : { data: [], error: null }
  if (error) throw new Error(error.message)
  const owedIds = new Set(owedBack.map(lead => lead.id))
  const ready = owedBack.concat(fresh.filter(lead => !owedIds.has(lead.id)))
  if (!ready.length) return { sent: 0, note: 'Nobody is waiting to be written to.' }

  const emails = ready.map(lead => String(lead.email).toLowerCase())
  const [held, byOutreach, byUs] = await Promise.all([
    suppressed(db, emails),
    writtenTo(db, emails),
    writtenHere(db, emails),
  ])

  const from = sender(studio)
  const tally = {
    sent: 0,
    held: 0,
    undeliverable: 0,
    failed: 0,
    caughtUp: 0,
    stoppedBy: null,
    mailboxClosed: null,
  }
  for (const lead of ready) {
    const back = owedIds.has(lead.id)
    if (!back && tally.sent - tally.caughtUp >= room) break
    if (Date.now() - startedAt + LETTER_NEEDS_MS > RUN_BUDGET_MS) break
    counts.examined += 1
    const address = String(lead.email).toLowerCase()

    if (held.has(address)) {
      await setStage(db, lead.id, 'unsubscribed')
      // The suppression list stops phone calls too.
      await stopMirror(db, lead.prospect_id)
      tally.held += 1
      continue
    }
    if (byOutreach.has(address) || byUs.has(address)) {
      // Left for a person to look at rather than writing to the same address twice.
      await setStage(db, lead.id, 'contacted')
      tally.held += 1
      continue
    }

    const verdict = await checkAddress(db, address)
    if (verdict.verdict === 'undeliverable') {
      await setStage(db, lead.id, 'undeliverable')
      tally.undeliverable += 1
      counts.changed += 1
      continue
    }

    // Rechecked before each letter, so a mailbox that fills mid-run stops here.
    const closed = await mailboxClosedReason(db)
    if (closed) {
      tally.mailboxClosed = closed
      break
    }

    const message = composeFor(lead, now)
    if (tally.sent) await wait(SPACING_MS)

    let providerId = null
    let refused = null
    try {
      providerId = await deliver(db, message, from, message.unsubscribe, transport)
    } catch (cause) {
      refused = cause
    }

    // Never reached the mail server, so no row is written and the company stays 'emailable'.
    if (refused instanceof MailboxClosed) {
      tally.mailboxClosed = refused.reason
      break
    }

    const at = new Date().toISOString()
    const logged = await db.from('new_business_messages').insert({
      lead_id: lead.id,
      to_address: message.to_address,
      subject: message.subject,
      body_text: message.body_text,
      status: refused ? 'failed' : 'sent',
      provider_id: providerId,
      error: refused ? String(refused.message ?? refused).slice(0, 2000) : null,
      sent_at: refused ? null : at,
    })
    if (logged.error) throw new Error(logged.error.message)

    if (refused) {
      console.error('new business send: %s failed: %s', message.to_address, refused.message)
      if (refused.verdict === 'undeliverable') await setStage(db, lead.id, 'undeliverable')
      tally.failed += 1
      counts.changed += 1
      // The mailbox refused, and `deliver` already set it resting, so stop. A catch-up stops on
      // any server refusal rather than pushing the rest of the backlog at the same mailbox.
      const stop = mailboxStopOf(refused)
      if (stop || (backlog && !(refused instanceof Undeliverable))) {
        tally.stoppedBy = String(stop ?? refused.message ?? refused).slice(0, 300)
        if (backlog) await endCatchUp(db, tally.stoppedBy)
        break
      }
      continue
    }

    byUs.add(address)
    const prospectId = await mirror(db, contactedRow(lead, at))
    await setStage(db, lead.id, 'contacted', { contacted_at: at, prospect_id: prospectId })
    tally.sent += 1
    if (back) tally.caughtUp += 1
    counts.changed += 1
  }

  const own = tally.sent - tally.caughtUp
  return {
    ...tally,
    sentToday: already + own,
    cap: settings.daily_cap,
    note:
      `Sent ${tally.sent} (${already + own} of ${settings.daily_cap} today), held ${tally.held}, undeliverable ${tally.undeliverable}, failed ${tally.failed}.` +
      (backlog ? ` Catch-up: ${tally.caughtUp} held letters went.` : '') +
      (tally.stoppedBy && backlog
        ? ` The mail server refused a send, so the catch-up is closed.`
        : '') +
      (tally.stoppedBy && !backlog
        ? ` The mail server refused a send, and the run stopped there: ${tally.stoppedBy}`
        : '') +
      (tally.mailboxClosed
        ? ` The run stopped where the mailbox closed: ${tally.mailboxClosed}`
        : ''),
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runNewBusinessJob({ request, response, job: 'send', work })
}
