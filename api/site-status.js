/**
 * Answers whether a client site should show its holding page (an invoice a week overdue).
 * Sites with no row, no customer or an exemption say no. Failures answer 503 uncached,
 * which the site middleware reads as no, so an outage never takes sites down.
 * GET ?site=example.com answers { paused }.
 */
import { holdsSite, siteName } from '../lib/utils/billing/OverdueUtility.js'
import { connect } from '../lib/services/db/DBClientService.js'
import { methodsOr405, servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { stripeList } from '../lib/services/stripe/StripeReadService.js'

// Prefer the read-only key: this endpoint never charges anything.
const SECRET_KEY = process.env.STRIPE_READONLY_KEY || process.env.STRIPE_SECRET_KEY || ''

const CACHED = 'public, max-age=0, s-maxage=300, stale-while-revalidate=300'

/**
 * Returns true when the site is held by an unpaid invoice. Throws when the database read fails.
 * @param {string} site The bare host, as `siteName` reads it.
 * @param {{db: object, list: Function, now: Date}} deps
 * @returns {Promise<boolean>}
 */
export async function isPaused(site, { db, list, now }) {
  const { data, error } = await db
    .from('client_sites')
    .select('stripe_customer, exempt')
    .eq('domain', site)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data || data.exempt || !data.stripe_customer) return false

  const { rows } = await list('invoices', { customer: data.stripe_customer, status: 'open' })
  return rows.some(invoice => holdsSite(invoice, now))
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (!methodsOr405(request, response, ['GET', 'HEAD'])) return

  const site = siteName(request.query?.site)
  if (!site) {
    response.setHeader('Cache-Control', CACHED)
    response.status(400).json({ error: 'Name the site to ask about, as ?site=example.com.' })
    return
  }

  const clients = connect()
  if (!clients || !SECRET_KEY) {
    response.setHeader('Cache-Control', 'no-store')
    response.status(503).json({ error: 'Site status is not configured on this deployment.' })
    return
  }

  try {
    const paused = await isPaused(site, {
      db: clients.db,
      list: (path, query) => stripeList(path, SECRET_KEY, query),
      now: new Date(),
    })
    response.setHeader('Cache-Control', CACHED)
    response.status(200).json({ paused })
  } catch (cause) {
    console.error('site-status: %s could not be read: %s', site, cause.message)
    response.setHeader('Cache-Control', 'no-store')
    response.status(503).json({ error: 'The site status could not be read.' })
  }
}
