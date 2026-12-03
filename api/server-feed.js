/**
 * Admin-only proxy for the Sunday Server's own health feed. The token proves the request
 * came from this site, since the server sits behind a public relay; it never reaches the browser.
 */
import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { methodsOr405, servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { reach } from '../lib/services/http/ReachService.js'

// No default address: the server is on a private network, so a missing setting refuses.
const UPSTREAM = process.env.SERVER_FEED_URL || ''
const TOKEN = process.env.SERVER_FEED_TOKEN || ''

// A home connection behind a relay can be slow; both attempts still fit the function time limit.
const TIMEOUT_MS = 12000
const ATTEMPTS = 2

// The host name sometimes fails to look up for five minutes at a time while the server is up,
// so the last good reading is served for up to 15 minutes; it carries its own updated_at.
const HOLD_MS = 15 * 60 * 1000
let held = null
let heldAt = 0

function describe(error) {
  if (error && error.status) return error.message
  if (error && error.name === 'AbortError') return 'the server timed out'
  if (error && error.name === 'SyntaxError') return 'the server sent malformed JSON'
  // `reach` throws socket errors bare and `fetch` wraps them in `cause`; the code is the diagnosis.
  if (error && error.code) return `the server was unreachable (${error.code})`
  const cause = error && error.cause
  if (cause && cause.code) return `the server was unreachable (${cause.code})`
  return 'the server was unreachable'
}

async function readFeed() {
  // `reach`, not `fetch`: the platform resolver sometimes says this name does not exist.
  const upstream = await reach(`${UPSTREAM}?t=${Date.now()}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: 'application/json', Authorization: `Bearer ${TOKEN}` },
  })
  if (!upstream.ok) {
    const status = new Error(`the server answered ${upstream.status}`)
    status.status = upstream.status
    throw status
  }
  return await upstream.json()
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (!methodsOr405(request, response, ['GET'])) return

  const clients = connect()
  if (!clients) return response.status(503).json({ error: 'The database is not configured.' })

  const account = await authorizeAdmin(clients, request.headers.authorization)
  if (account.status) return response.status(account.status).json({ error: account.error })

  if (!UPSTREAM || !TOKEN) {
    return response
      .status(503)
      .json({ error: 'This deployment has not been told where the server is.' })
  }

  let last = null
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const body = await readFeed()
      held = body
      heldAt = Date.now()
      response.setHeader('Cache-Control', 'private, no-store')
      response.status(200).json(body)
      return
    } catch (error) {
      last = error
      // An HTTP status is a real answer, not a lost connection, so retrying would not help.
      if (error && error.status) break
    }
  }

  // The reason goes only to the log; the page shows the same message for every failure.
  const reason = describe(last)

  if (held && Date.now() - heldAt < HOLD_MS) {
    console.error('server-feed: %s reading %s, holding the last reading', reason, UPSTREAM, last)
    response.setHeader('Cache-Control', 'private, no-store')
    response.status(200).json(held)
    return
  }

  console.error('server-feed: %s reading %s', reason, UPSTREAM, last)
  response
    .status(502)
    .json({ error: 'The server could not be reached just now. This page keeps trying.' })
}
