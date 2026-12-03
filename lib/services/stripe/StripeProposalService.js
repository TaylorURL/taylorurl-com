// Stripe checkout allows one billing interval, so longer-interval lines are charged once
// there and opened here as their own subscriptions. Webhook retries are safe: idempotency keys plus paid_later.

import { timedFetch } from '../http/TimedFetchService.js'
import { UUID_PATTERN } from '../../utils/db/FieldUtility.js'
import { PERS } from '../../../src/utils/checkout/ProposalUtility.js'
import { ensureProduct } from './StripeCatalogueService.js'

const STRIPE_API = 'https://api.stripe.com/v1'

const TIMEOUT_MS = 10000

// Stripe rejects an anchor past the first period by its own clock; this margin covers clock skew.
const ANCHOR_MARGIN_SECONDS = 600

function idOf(object) {
  return typeof object === 'string' ? object : object?.id || null
}

/** The proposal id in a session's metadata, or null. */
export function proposalOf(session) {
  const held = session?.metadata?.proposal
  return typeof held === 'string' && UUID_PATTERN.test(held.trim()) ? held.trim() : null
}

/**
 * Lines charged once at checkout that still need a subscription; null when the field is unreadable.
 * @returns {Array<{name: string, cents: number, per: string}>|null}
 */
export function laterLines(session) {
  const held = session?.metadata?.later
  if (!held) return []
  let lines
  try {
    lines = JSON.parse(held)
  } catch {
    return null
  }
  if (!Array.isArray(lines)) return null
  const fit = lines.every(
    line =>
      typeof line?.name === 'string' &&
      line.name.trim() &&
      Number.isInteger(line.cents) &&
      line.cents > 0 &&
      PERS[line.per]?.interval
  )
  return fit ? lines : null
}

/**
 * First bill date one period on, clamped to month end (Nov 30 + quarter = Feb 28).
 * @param {string} per `quarter`, `year` or `month`.
 * @param {Date} [now]
 * @returns {number} Unix seconds.
 */
export function anchorAfter(per, now = new Date()) {
  const months = PERS[per].months
  const target = new Date(now.getTime())
  const day = target.getUTCDate()
  target.setUTCDate(1)
  target.setUTCMonth(target.getUTCMonth() + months)
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, last))
  return Math.floor(target.getTime() / 1000) - ANCHOR_MARGIN_SECONDS
}

/** Form body for one later subscription; no proration because checkout already paid the first period. */
export function laterFields({ session, lines, per, products, paymentMethod, anchor }) {
  const body = new URLSearchParams()
  body.append('customer', idOf(session.customer))
  body.append('default_payment_method', paymentMethod)
  body.append('billing_cycle_anchor', String(anchor))
  body.append('proration_behavior', 'none')
  body.append('automatic_tax[enabled]', 'true')
  const business = session?.metadata?.business_name || ''
  body.append('description', business ? `TaylorURL services for ${business}` : 'TaylorURL services')
  body.append('metadata[proposal]', session.metadata.proposal)
  body.append('metadata[checkout]', session.id)
  if (business) body.append('metadata[business_name]', business)
  lines.forEach((line, at) => {
    body.append(`items[${at}][quantity]`, '1')
    body.append(`items[${at}][price_data][currency]`, 'usd')
    body.append(`items[${at}][price_data][unit_amount]`, String(line.cents))
    body.append(`items[${at}][price_data][product]`, products.get(line.name))
    body.append(`items[${at}][price_data][recurring][interval]`, PERS[per].interval)
    body.append(`items[${at}][price_data][recurring][interval_count]`, String(PERS[per].count))
  })
  return body
}

async function stripe(path, secret, { body, idempotency } = {}) {
  const answer = await timedFetch(
    `${STRIPE_API}/${path}`,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${secret}`,
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(idempotency ? { 'Idempotency-Key': idempotency } : {}),
      },
      ...(body ? { body } : {}),
    },
    TIMEOUT_MS
  )
  const payload = await answer.json().catch(() => ({}))
  if (!answer.ok) throw new Error(payload?.error?.message || `Stripe answered ${answer.status}.`)
  return payload
}

async function openLater(session, lines, secret) {
  const opened = idOf(session.subscription)
  if (!opened) throw new Error('the checkout opened no subscription to take the card from')
  const subscription = await stripe(`subscriptions/${opened}`, secret)
  const paymentMethod = idOf(subscription.default_payment_method)
  if (!paymentMethod) throw new Error('the checkout subscription holds no card')

  const products = new Map()
  for (const line of lines) {
    if (!products.has(line.name)) products.set(line.name, await ensureProduct(line.name, secret))
  }

  const ids = []
  for (const per of [...new Set(lines.map(line => line.per))]) {
    const made = await stripe('subscriptions', secret, {
      body: laterFields({
        session,
        lines: lines.filter(line => line.per === per),
        per,
        products,
        paymentMethod,
        anchor: anchorAfter(per),
      }),
      idempotency: `proposal-later-${session.id}-${per}`,
    })
    ids.push(made.id)
  }
  return ids
}

/**
 * Marks a proposal paid and opens its later subscriptions. A missing profile is skipped
 * (a retry cannot fix it); a Stripe failure returns error so the webhook answers 500 and Stripe retries.
 * @param {object} db A service-role Supabase client.
 * @param {object} session The paid checkout session.
 * @param {string} secret The account's secret key.
 * @returns {Promise<{skipped?: boolean, repeat?: boolean, later?: string[], error?: string}>}
 */
export async function settleProposal(db, session, secret) {
  const id = proposalOf(session)
  if (!id) return { skipped: true }

  const { data: profile, error: readError } = await db
    .from('proposals')
    .select('id, paid_session, paid_later')
    .eq('id', id)
    .maybeSingle()
  if (readError) return { error: readError.message }
  if (!profile) {
    console.error('proposal: a paid checkout named a profile that is not there: %s', id)
    return { skipped: true }
  }
  if (profile.paid_session === session.id && Array.isArray(profile.paid_later)) {
    return { repeat: true, later: profile.paid_later }
  }

  const lines = laterLines(session)
  if (lines === null) return { error: 'the later lines on the session will not read' }

  let later = []
  if (lines.length) {
    if (!secret) return { error: 'no Stripe key to open the later subscriptions with' }
    try {
      later = await openLater(session, lines, secret)
    } catch (cause) {
      return { error: cause.message }
    }
  }

  const addons = String(session?.metadata?.addons || '')
    .split(' | ')
    .map(name => name.trim())
    .filter(Boolean)
  const { error: writeError } = await db
    .from('proposals')
    .update({
      status: 'paid',
      paid_at: new Date().toISOString(),
      paid_session: session.id,
      paid_addons: addons,
      paid_later: later,
    })
    .eq('id', id)
  if (writeError) return { error: writeError.message }
  return { later }
}
