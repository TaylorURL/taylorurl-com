/**
 * Read-only billing record built live from Stripe on each request; never mirrored, so
 * Stripe stays the single answer. GET returns { clients, payments, totals, complete }.
 */

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { stripeList } from '../lib/services/stripe/StripeReadService.js'
import {
  clientKey,
  isClient,
  loadRoster,
  recurringLine,
  setupCents,
} from '../lib/services/stripe/RosterService.js'

// Prefer the read-only key: the checkout key can charge cards, which this endpoint never needs.
const SECRET_KEY = process.env.STRIPE_READONLY_KEY || process.env.STRIPE_SECRET_KEY || ''

const YEAR_SECONDS = 365 * 24 * 60 * 60

function money(cents) {
  if (!Number.isInteger(cents)) return 'an unknown amount'
  const dollars = (cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `$${dollars}`
}

// Read price and period off the item: the subscription's `plan` copy is deprecated.
function recurringFrom(subscription) {
  const item = subscription?.items?.data?.[0]
  const price = item?.price
  if (!price) return null
  return {
    cents: Number.isInteger(price.unit_amount) ? price.unit_amount : null,
    interval: price.recurring?.interval || 'month',
    every: price.recurring?.interval_count || 1,
    nextAt: item.current_period_end || null,
  }
}

// An active subscription wins over a cancelled one; with none, the last paid invoice sets the fee.
function arrangementFor({ subscriptions, invoices, key, cardOnFile, roster }) {
  const live = subscriptions.find(one => one.status === 'active' || one.status === 'trialing')
  const chosen = live || subscriptions[0]

  if (chosen) {
    const recurring = recurringFrom(chosen)
    const over = chosen.status === 'canceled'
    return {
      ...recurring,
      // A cancelled subscription still carries its period end, which is not a next charge.
      nextAt: over ? null : recurring?.nextAt || null,
      source: 'stripe',
      status: chosen.status,
      collection: chosen.collection_method || null,
      // Stripe cancels on its own after failed retries; that client usually has not left.
      lapsed: over && chosen.cancellation_details?.reason === 'payment_failed',
      endsAtPeriod: Boolean(chosen.cancel_at_period_end),
      startedAt: chosen.start_date || chosen.created || null,
      endedAt: chosen.ended_at || null,
      // Stripe falls back to the customer's default card when the subscription has none.
      hasCard: Boolean(chosen.default_payment_method || cardOnFile),
      subscriptionId: chosen.id,
    }
  }

  if (!roster.offStripe.has(key)) return null

  const last = invoices.find(one => one.status === 'paid' && recurringLine(one, roster))
  const fee = last ? recurringLine(last, roster) : null
  if (!fee) return null

  return {
    cents: fee.cents,
    interval: fee.interval,
    every: 1,
    // A hand-billed monthly fee has no predictable next date.
    nextAt: fee.interval === 'year' ? last.created + YEAR_SECONDS : null,
    source: 'hand',
    status: 'hand',
    collection: 'send_invoice',
    lapsed: false,
    endsAtPeriod: false,
    startedAt: last.created,
    endedAt: null,
    hasCard: false,
    subscriptionId: null,
  }
}

function monthlyCents(arrangement) {
  if (!arrangement?.cents) return 0
  if (arrangement.status !== 'active' && arrangement.status !== 'hand') return 0
  const every = arrangement.every || 1
  if (arrangement.interval === 'year') return Math.round(arrangement.cents / (12 * every))
  if (arrangement.interval === 'week') return Math.round((arrangement.cents * 52) / (12 * every))
  if (arrangement.interval === 'day') return Math.round((arrangement.cents * 365) / (12 * every))
  return Math.round(arrangement.cents / every)
}

// Cancellations are always reported: whether the client left cannot be told from Stripe.
function troublesFor({ arrangement, invoices, charges, key, now, roster }) {
  const troubles = []

  const byHand = roster.offStripe.get(key)
  if (byHand) troubles.push({ code: 'no-subscription', note: byHand })

  if (arrangement?.lapsed) {
    troubles.push({
      code: 'lapsed',
      note: 'Stripe stopped the subscription after the card kept failing. Nothing bills this client until you start a new one.',
    })
  } else if (arrangement?.status === 'canceled') {
    troubles.push({
      code: 'canceled',
      note: 'The subscription is cancelled. Nothing bills this client again.',
    })
  }

  if (arrangement?.endsAtPeriod) {
    troubles.push({
      code: 'ending',
      note: 'The subscription is set to stop at the end of the paid period.',
    })
  }

  if (
    arrangement?.status === 'active' &&
    arrangement.collection === 'charge_automatically' &&
    !arrangement.hasCard
  ) {
    troubles.push({
      code: 'no-card',
      note: 'The subscription charges a card automatically and no card is saved against it.',
    })
  }

  for (const invoice of invoices) {
    if (invoice.status !== 'open') continue
    const overdue = invoice.due_date && invoice.due_date < now
    troubles.push({
      code: overdue ? 'overdue' : 'open',
      note: overdue
        ? `An invoice for ${money(invoice.total)} was due and has not been paid.`
        : `An invoice for ${money(invoice.total)} is out and not yet paid.`,
    })
  }

  // Only the latest charge counts; an old refusal since paid off is not a problem.
  const latest = charges[0]
  if (latest?.status === 'failed') {
    troubles.push({
      code: 'failed',
      note: `The last payment of ${money(latest.amount)} was refused${
        latest.failure_message ? `: ${latest.failure_message}` : '.'
      }`,
    })
  }

  return troubles
}

// An invoice with both fees files under the recurring one; setup is already reported per client.
function kindOf(invoice, subscribed, roster) {
  const recurring = recurringLine(invoice, roster)
  if (recurring) return recurring.interval === 'year' ? 'yearly' : 'monthly'
  if (setupCents(invoice, roster) > 0) return 'setup'
  return subscribed ? 'monthly' : 'other'
}

function describe(invoice) {
  const lines = (invoice?.lines?.data || []).map(line => line?.description).filter(Boolean)
  return lines.length ? lines.join(' · ') : 'No description'
}

/**
 * Builds the billing record from Stripe rows; kept apart from the handler so it runs on fixtures.
 * @param {{customers: object[], subscriptions: object[], invoices: object[],
 *   charges: object[], roster: object, now?: number}} account
 * @returns {{clients: object[], payments: object[], totals: object}}
 */
export function buildRecord({
  customers,
  subscriptions,
  invoices,
  charges,
  roster,
  now = Math.floor(Date.now() / 1000),
}) {
  // Money on no client customer belongs to the account's other businesses and is dropped.
  const keyOf = new Map()
  const held = new Map()
  const per = new Map()

  for (const customer of customers) {
    if (!isClient(customer, roster)) continue
    const key = clientKey(customer)
    if (!key) continue
    keyOf.set(customer.id, key)
    if (!per.has(key)) per.set(key, { subscriptions: [], invoices: [], charges: [] })

    const standing = held.get(key)
    // The newest customer record names the client; later records carry the business name.
    if (!standing || (customer.created || 0) > standing.created) {
      held.set(key, {
        key,
        email: customer.email,
        name: customer.individual_name || customer.name || null,
        business: customer.business_name || customer.name || null,
        created: customer.created || 0,
        cardOnFile: Boolean(customer.invoice_settings?.default_payment_method),
      })
    }
  }

  for (const subscription of subscriptions) {
    per.get(keyOf.get(subscription.customer))?.subscriptions.push(subscription)
  }
  for (const invoice of invoices) {
    per.get(keyOf.get(invoice.customer))?.invoices.push(invoice)
  }
  for (const charge of charges) {
    per.get(keyOf.get(charge.customer))?.charges.push(charge)
  }

  const newestFirst = (a, b) => (b.created || 0) - (a.created || 0)

  const rows = []
  const payments = []

  for (const [key, client] of held) {
    const mine = per.get(key)
    mine.subscriptions.sort(newestFirst)
    mine.invoices.sort(newestFirst)
    mine.charges.sort(newestFirst)

    const arrangement = arrangementFor({
      subscriptions: mine.subscriptions,
      invoices: mine.invoices,
      key,
      cardOnFile: client.cardOnFile,
      roster,
    })

    // Void, draft and $0 invoices (Stripe writes $0 on mid-period changes) were never money.
    const real = mine.invoices.filter(
      one => (one.status === 'paid' || one.status === 'open') && (one.total || 0) > 0
    )

    let paidCents = 0
    let openCents = 0
    let setup = null

    for (const invoice of real) {
      if (invoice.status === 'paid') paidCents += invoice.total || 0
      else openCents += invoice.total || 0

      // Setup is read per line: one invoice can carry setup and the first year together.
      const upFront = setupCents(invoice, roster)
      if (upFront > 0 && invoice.status === 'paid' && !setup) {
        setup = { cents: upFront, at: invoice.created, invoiceId: invoice.id }
      }

      payments.push({
        id: invoice.id,
        at: invoice.created,
        cents: invoice.total || 0,
        status: invoice.status,
        kind: kindOf(invoice, Boolean(mine.subscriptions.length), roster),
        key,
        name: client.name,
        business: client.business,
        description: describe(invoice),
        number: invoice.number || null,
        url: invoice.hosted_invoice_url || null,
      })
    }

    const dates = real.map(one => one.created).filter(Boolean)

    rows.push({
      key,
      email: client.email,
      name: client.name,
      business: client.business,
      arrangement,
      monthlyCents: monthlyCents(arrangement),
      setup,
      paidCents,
      openCents,
      payments: real.length,
      firstAt: dates.length ? Math.min(...dates) : null,
      lastAt: dates.length ? Math.max(...dates) : null,
      troubles: troublesFor({
        arrangement,
        invoices: mine.invoices,
        charges: mine.charges,
        key,
        now,
        roster,
      }),
    })
  }

  // A customer with no payments and nothing recurring is an unused record, not a client.
  const record = rows.filter(one => one.payments > 0 || one.arrangement)

  record.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0))
  payments.sort((a, b) => (b.at || 0) - (a.at || 0))

  return {
    clients: record,
    payments,
    totals: {
      clients: record.length,
      paying: record.filter(one => one.monthlyCents > 0).length,
      monthlyCents: record.reduce((sum, one) => sum + one.monthlyCents, 0),
      collectedCents: record.reduce((sum, one) => sum + one.paidCents, 0),
      openCents: record.reduce((sum, one) => sum + one.openCents, 0),
      troubled: record.filter(one => one.troubles.length).length,
    },
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed.' })
  }

  const clients = connect()
  if (!clients) return response.status(503).json({ error: 'The database is not configured.' })

  const account = await authorizeAdmin(clients, request.headers.authorization)
  if (account.status) return response.status(account.status).json({ error: account.error })

  if (!SECRET_KEY) {
    return response.status(503).json({ error: 'No Stripe key is set on this deployment.' })
  }

  // Without the roster every figure is wrong, so refuse rather than show a wrong money screen.
  const roster = await loadRoster(clients.db)
  if (!roster) return response.status(503).json({ error: 'The roster could not be read.' })

  let customers
  let subscriptions
  let invoices
  let charges
  try {
    ;[customers, subscriptions, invoices] = await Promise.all([
      stripeList('customers', SECRET_KEY),
      stripeList('subscriptions', SECRET_KEY, { status: 'all' }),
      stripeList('invoices', SECRET_KEY),
    ])
  } catch (fault) {
    console.error('payments-admin: Stripe would not answer', fault.message)
    return response.status(502).json({ error: 'Stripe could not be read.' })
  }

  // Charges only add refused-card flags, so a key without charge access still works.
  try {
    charges = await stripeList('charges', SECRET_KEY)
  } catch (fault) {
    console.error('payments-admin: the charges were not read', fault.message)
    charges = { rows: [], complete: true }
  }

  const complete =
    customers.complete && subscriptions.complete && invoices.complete && charges.complete

  const record = buildRecord({
    customers: customers.rows,
    subscriptions: subscriptions.rows,
    invoices: invoices.rows,
    charges: charges.rows,
    roster,
  })

  response.setHeader('Cache-Control', 'no-store')
  return response.status(200).json({ ...record, complete })
}
