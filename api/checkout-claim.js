// After Stripe checkout: answers who paid (email, name, business, never prices) to anyone with a paid
// session id, and a sign-in token only to the browser holding the one-time claim key from the success URL.

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import { connect } from '../lib/services/db/DBClientService.js'
import { openBuyerAccount, claimSpent, spendClaim } from '../lib/services/auth/BuyerService.js'
import { claimHolds, withinClaimWindow } from '../lib/utils/stripe/ClaimUtility.js'
import { buyerEmail, readSession } from '../lib/services/stripe/StripeSessionService.js'

const SECRET_KEY = process.env.STRIPE_SECRET_KEY || ''

// Checked before use in a URL so a value with a slash cannot reach another Stripe endpoint.
const SESSION_ID = /^cs_[A-Za-z0-9_]{10,255}$/

// A buyer asks a few times at most; counted per connection because the session id is what gets guessed.
const claimWindow = callerWindow({ limit: 20, windowMs: 10 * 60 * 1000 })

// Capped because these are drawn on screen.
const held = value =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, 120) : null

// Unpaid and refused come back the same so neither reveals whether the id is real.
async function paidSession(id) {
  const { answer: read, session } = await readSession(id, SECRET_KEY)
  if (!read.ok || session?.payment_status !== 'paid') return null
  return session
}

/**
 * Minting comes before the spent check because minting returns the account to check;
 * a replay's token is discarded here.
 * @returns {Promise<{token: string, type: string}|null>}
 */
async function wayIn(db, session, email) {
  const opened = await openBuyerAccount(db, { email, name: held(session?.customer_details?.name) })
  if (opened.error) {
    console.error('checkout-claim: the account was not opened', opened.error.message)
    return null
  }

  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email })
  if (error || !data?.properties?.hashed_token || !data?.user) {
    console.error('checkout-claim: no way in was minted', error?.message || 'nothing came back')
    return null
  }

  if (claimSpent(data.user, session.id)) return null

  const spent = await spendClaim(db, data.user, session.id)
  if (spent) {
    // A key that cannot be marked spent would work twice, so refuse; the buyer can reset the password.
    console.error('checkout-claim: the key was not spent', spent.message)
    return null
  }

  return {
    token: data.properties.hashed_token,
    type: data.properties.verification_type || 'magiclink',
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: 'Method not allowed.' })
  }
  if (!SECRET_KEY) return response.status(503).json({ error: 'Not available right now.' })

  const payload = request.body || {}
  const id = typeof payload.session === 'string' ? payload.session.trim() : ''
  if (!SESSION_ID.test(id)) return response.status(400).json({ error: 'Which checkout?' })

  if (!claimWindow.allows(callerAddress(request))) {
    return response.status(429).json({ error: 'Too many attempts. Try again shortly.' })
  }

  let session
  try {
    session = await paidSession(id)
  } catch (error) {
    console.error(
      `checkout-claim: ${error?.name === 'AbortError' ? 'Stripe timed out' : 'Stripe unreachable'}`
    )
    return response.status(502).json({ error: 'That could not be read.' })
  }

  if (!session)
    return response.status(404).json({ error: 'No paid checkout under that reference.' })

  const email = buyerEmail(session)
  if (!email) {
    console.error('checkout-claim: a paid session carried no address')
    return response.status(404).json({ error: 'No paid checkout under that reference.' })
  }

  const buyer = {
    email,
    name: held(session?.customer_details?.name),
    business: held(session?.metadata?.business_name),
  }

  response.setHeader('Cache-Control', 'no-store')

  // Cheap checks first, so a replayed URL never touches an account.
  const offered = typeof payload.claim === 'string' ? payload.claim.trim() : ''
  const earned =
    claimHolds(session?.metadata?.claim, offered) && withinClaimWindow(session?.created)
  if (!earned) return response.status(200).json(buyer)

  const connected = connect()
  if (!connected) {
    console.error('checkout-claim: no database keys, nobody was signed in')
    return response.status(200).json(buyer)
  }

  const way = await wayIn(connected.db, session, email)
  return response.status(200).json(way ? { ...buyer, ...way } : buyer)
}
