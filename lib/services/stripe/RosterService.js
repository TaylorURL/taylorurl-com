// A website client is any Stripe customer: other trades on the account take counter payments with no customer.
// Exceptions name real people, so they live in the stripe_roster table, never in this public repo.

/**
 * An empty roster. Never use it as a fallback: it would count the studio's own card as a client.
 *
 * @returns {{notClients: Map<string, string>, setupInvoices: Map<string, string>, offStripe: Map<string, string>}}
 */
function emptyRoster() {
  return { notClients: new Map(), setupInvoices: new Map(), offStripe: new Map() }
}

/**
 * Reads the roster from the database.
 *
 * @param {object} db A service-role Supabase client.
 * @returns {Promise<{notClients: Map, setupInvoices: Map, offStripe: Map}|null>}
 *   The roster, or null where the table could not be read.
 */
export async function loadRoster(db) {
  const { data, error } = await db.from('stripe_roster').select('kind, ref, note')
  if (error) {
    console.error('roster: the roster could not be read', error.message)
    return null
  }

  const roster = emptyRoster()
  // not_client: customer id. setup_invoice: invoice id that is all setup fee. off_stripe: address of a client billed by hand.
  const into = {
    not_client: roster.notClients,
    setup_invoice: roster.setupInvoices,
    off_stripe: roster.offStripe,
  }
  for (const row of data || []) {
    const bucket = into[row?.kind]
    if (bucket && row.ref) bucket.set(row.ref, row.note || '')
  }
  return roster
}

const SETUP_WORDS = /set[- ]?up/i

/** Words that mark a yearly fee. */
const YEARLY_WORDS = /annual|yearly/i

/**
 * @param {object} customer A Stripe customer.
 * @param {{notClients: Map<string, string>}} roster The roster.
 * @returns {boolean}
 */
export function isClient(customer, roster) {
  return Boolean(customer?.id) && !roster.notClients.has(customer.id)
}

/**
 * The lowercased email a client is keyed on, so two customer records for one person merge.
 *
 * @param {object} customer A Stripe customer.
 * @returns {string|null}
 */
export function clientKey(customer) {
  const email = customer?.email
  return typeof email === 'string' && email.includes('@') ? email.trim().toLowerCase() : null
}

/**
 * The setup fee on an invoice, summed line by line since one invoice can hold setup and a year together.
 *
 * @param {object} invoice A Stripe invoice.
 * @param {{setupInvoices: Map<string, string>}} roster The roster.
 * @returns {number} Cents of up-front fee, or zero where the invoice held none.
 */
export function setupCents(invoice, roster) {
  if (!invoice) return 0
  if (roster.setupInvoices.has(invoice.id)) return invoice.total || 0
  return (invoice.lines?.data || [])
    .filter(line => SETUP_WORDS.test(line?.description || ''))
    .reduce((sum, line) => sum + (line.amount || 0), 0)
}

/**
 * The recurring fee on a hand-written invoice; subscriptions state their own price. Null for roster setup invoices.
 *
 * @param {object} invoice A Stripe invoice.
 * @param {{setupInvoices: Map<string, string>}} roster The roster.
 * @returns {{cents: number, interval: string}|null}
 */
export function recurringLine(invoice, roster) {
  if (!invoice || roster.setupInvoices.has(invoice.id)) return null
  const lines = (invoice.lines?.data || []).filter(
    line => !SETUP_WORDS.test(line?.description || '')
  )
  if (!lines.length) return null

  const cents = lines.reduce((sum, line) => sum + (line.amount || 0), 0)
  if (!cents) return null

  const yearly = lines.some(line => YEARLY_WORDS.test(line?.description || ''))
  return { cents, interval: yearly ? 'year' : 'month' }
}
