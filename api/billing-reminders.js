// Monday letters to clients with an invoice a week or more overdue (the same rule that takes a site offline).
// Cron fires at both UTC hours 9 AM Central can fall on; the billing_reminders unique (customer, day) row stops a second letter.
// Who is left alone and which bills have had all their letters come from two database views the
// client billing monitor reads too: billing_left_alone and billing_letters_spent.

import { holdsSite } from '../lib/utils/billing/OverdueUtility.js'
import { runJob } from '../lib/services/jobs/JobRuntimeService.js'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { isScheduler } from '../lib/utils/http/SchedulerUtility.js'
import { sendNotice } from '../lib/services/mail/NoticeService.js'
import {
  REMINDER_FROM,
  REMINDER_REPLY_TO,
  overdueReminder,
} from '../lib/utils/mail/OverdueReminderUtility.js'
import { ownsSchedules } from '../lib/utils/site/SiteScheduleUtility.js'
import { stripeList } from '../lib/services/stripe/StripeReadService.js'
import { clockIn, dayIn } from '../lib/utils/time/ZoneUtility.js'

/** Prefers the read-only key; see api/payments-admin.js. */
const SECRET_KEY = process.env.STRIPE_READONLY_KEY || process.env.STRIPE_SECRET_KEY || ''
const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

export const config = { maxDuration: 60 }

/** Hour in Central time. */
export const SEND_HOUR = 9

/** Postgres unique-violation code. */
const ALREADY_CLAIMED = '23505'

/** True on a Monday at or after SEND_HOUR Central. */
export function isSendingTime(now) {
  const clock = clockIn(now)
  return clock?.weekday === 'Mon' && clock.hour >= SEND_HOUR
}

function customerOf(invoice) {
  return typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id || null
}

/**
 * Writes this Monday's letters; takes injected db, Stripe list, mailer and clock.
 * @returns {Promise<{sent: string[], already: string[], failed: string[], complete: boolean}>}
 *   invoice numbers per outcome, and whether Stripe's list was read to the end.
 */
export async function remind({ db, list, send, now }) {
  const outcome = { sent: [], already: [], failed: [], complete: true }

  const open = await list('invoices', { status: 'open' })
  outcome.complete = open.complete
  const late = open.rows.filter(invoice => holdsSite(invoice, now))
  if (!late.length) return outcome

  // Never-clients and customers whose site is exempt are left alone whatever they owe.
  const { data: aloneRows, error: aloneError } = await db
    .from('billing_left_alone')
    .select('stripe_customer')
    .limit(1000)
  if (aloneError) throw new Error(`the left-alone list could not be read: ${aloneError.message}`)
  const leftAlone = new Set((aloneRows || []).map(row => row.stripe_customer))

  // A bill that has had its letters is the monitor's to raise with the owner, so it gets no more.
  const { data: spentRows, error: spentError } = await db
    .from('billing_letters_spent')
    .select('invoice')
    .limit(1000)
  if (spentError) throw new Error(`the spent letters could not be read: ${spentError.message}`)
  const spent = new Set((spentRows || []).map(row => row.invoice))

  const owedBy = new Map()
  for (const invoice of late) {
    const id = customerOf(invoice)
    if (!id || leftAlone.has(id) || spent.has(invoice.number || invoice.id)) continue
    if (!owedBy.has(id)) owedBy.set(id, [])
    owedBy.get(id).push(invoice)
  }

  const customers = new Map((await list('customers', {})).rows.map(row => [row.id, row]))

  const { data: siteRows, error: sitesError } = await db
    .from('client_sites')
    .select('domain, stripe_customer, exempt')
    .limit(1000)
  if (sitesError) throw new Error(sitesError.message)

  const day = dayIn(now)
  for (const [id, invoices] of owedBy) {
    const customer = customers.get(id) || { id }
    const email = customer.email || invoices[0].customer_email
    if (!email) continue
    const numbers = invoices.map(invoice => invoice.number || invoice.id)

    const { error: claimError } = await db.from('billing_reminders').insert({
      stripe_customer: id,
      sent_on: day,
      invoices: numbers,
      email,
    })
    if (claimError) {
      if (claimError.code !== ALREADY_CLAIMED) throw new Error(claimError.message)
      outcome.already.push(...numbers)
      continue
    }

    // Exempt sites are not offline, so they are not named in the letter.
    const sites = (siteRows || [])
      .filter(row => row.stripe_customer === id && !row.exempt)
      .map(row => row.domain)
      .sort()

    try {
      const letter = overdueReminder({ customer, invoices, sites })
      const providerId = await send(letter, email, `billing-reminder-${id}-${day}`)
      await db
        .from('billing_reminders')
        .update({ provider_id: providerId })
        .eq('stripe_customer', id)
        .eq('sent_on', day)
      outcome.sent.push(...numbers)
    } catch (cause) {
      console.error(
        'billing-reminders: the letter for %s did not go: %s',
        numbers.join(', '),
        cause.message
      )
      await db.from('billing_reminders').delete().eq('stripe_customer', id).eq('sent_on', day)
      outcome.failed.push(...numbers)
    }
  }

  return outcome
}

/**
 * One run of the reminders, with the run row `runJob` opens around it. A cron hour that is not the
 * sending hour still leaves a row, so a week with no letters is told apart from a week that never ran.
 */
export async function work({ db, counts }, now = new Date()) {
  if (!isSendingTime(now)) {
    const clock = clockIn(now)
    return {
      due: false,
      note: `It is ${clock.weekday} ${clock.hour}:00 in Texas, not Monday at nine or later, so no reminders were due.`,
    }
  }
  if (!SECRET_KEY || !RESEND_API_KEY) {
    return { status: 503, error: 'billing reminders not configured' }
  }

  const outcome = await remind({
    db,
    list: (path, query) => stripeList(path, SECRET_KEY, query),
    send: ({ subject, text, html }, email, idempotency) =>
      sendNotice({ subject, text, html, replyTo: REMINDER_REPLY_TO }, RESEND_API_KEY, {
        from: REMINDER_FROM,
        to: [email],
        urgent: false,
        // A send that timed out may still have gone, and the claim is dropped for a second try.
        idempotency,
      }),
    now,
  })
  counts.examined = outcome.sent.length + outcome.already.length + outcome.failed.length
  counts.changed = outcome.sent.length

  // `runJob` saves only `error` on the run, so what was given up goes there for Job Watch to raise.
  const gaveUp = []
  if (outcome.failed.length)
    gaveUp.push(`the letter(s) for ${outcome.failed.join(', ')} did not send`)
  if (!outcome.complete) gaveUp.push('Stripe\u2019s open invoices were not read to the end')

  return {
    due: true,
    ...outcome,
    ...(gaveUp.length ? { error: gaveUp.join('; ') } : {}),
    note: `${outcome.sent.length} reminder(s) sent, ${outcome.already.length} already sent today, ${outcome.failed.length} failed${outcome.complete ? '' : '; Stripe\u2019s open invoices were not read to the end'}.`,
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  // Both projects register every cron (vercel.json is read before the build); only one acts.
  if (!ownsSchedules()) return response.status(204).end()

  // The reminders are the schedule's alone, so this is answered before `runJob`, which would
  // otherwise let an admin send them by hand.
  if (!isScheduler(request.headers.authorization)) {
    response.status(401).json({ error: 'not authorized' })
    return
  }
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    response.status(405).json({ error: 'GET or POST only' })
    return
  }

  await runJob({ request, response, job: 'billing-reminders', work })
}
