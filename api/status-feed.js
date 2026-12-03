import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { reach } from '../lib/services/http/ReachService.js'
/**
 * Public proxy for the uptime monitor feed, with a short edge cache. Uses `reach` because the
 * platform resolver cannot find the monitor's host name.
 */

const UPSTREAM = process.env.STATUS_FEED_URL || ''

// A home connection behind a relay can be slow; both attempts still fit the function time limit.
const TIMEOUT_MS = 12000
const ATTEMPTS = 2

// The home upload link often drops the ~86KB transfer, so the last good reading is served
// for up to 15 minutes; it carries the monitor's own updated_at.
const HOLD_MS = 15 * 60 * 1000
let held = null
let heldAt = 0

function describe(error) {
  if (error && error.status) return error.message
  if (error && error.name === 'AbortError') return 'upstream timed out'
  if (error && error.name === 'SyntaxError') return 'upstream sent malformed JSON'
  // `reach` throws socket errors bare and `fetch` wraps them in `cause`; the code is the diagnosis.
  if (error && error.code) return `upstream unreachable (${error.code})`
  const cause = error && error.cause
  if (cause && cause.code) return `upstream unreachable (${cause.code})`
  return 'upstream unreachable'
}

// Projects kept off every status board; dropped here so they never reach a browser.
const WITHHELD = ['domebreak']

function withheld(row) {
  const fields = [row && row.id, row && row.name, row && row.domain, row && row.site]
    .concat((row && row.domains) || [])
    .filter(Boolean)
    .map(value =>
      String(value)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
    )
  return fields.some(field => WITHHELD.some(name => field.includes(name.replace(/[^a-z0-9]/g, ''))))
}

// Removes withheld projects and adjusts the outage count and overall status to match what is left.
function present(body) {
  if (!body || !Array.isArray(body.sites)) return body
  const hidden = body.sites.filter(withheld)
  if (!hidden.length) return body

  const sites = body.sites.filter(row => !withheld(row))
  const names = new Set(hidden.map(row => String(row.name || '').toLowerCase()))
  const incidents = (body.incidents || []).filter(
    entry => !names.has(String(entry.site || '').toLowerCase()) && !withheld(entry)
  )

  const surrendered = hidden.filter(row => (row.uptime_30d ?? 100) < 100).length
  const troubled = sites.some(row => row.status && row.status !== 'operational')

  return {
    ...body,
    sites,
    incidents,
    outages_30d: Math.max((body.outages_30d ?? 0) - surrendered, 0),
    overall: troubled ? body.overall : 'operational',
  }
}

async function readFeed() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const upstream = await reach(`${UPSTREAM}?t=${Date.now()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!upstream.ok) {
      const status = new Error(`upstream returned ${upstream.status}`)
      status.status = upstream.status
      throw status
    }
    return await upstream.json()
  } finally {
    clearTimeout(timer)
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (!UPSTREAM) {
    response.status(503).json({
      error:
        'The status feed is not available. Get in touch if you need to know whether a site is up.',
    })
    return
  }

  let last = null
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const body = await readFeed()
      held = body
      heldAt = Date.now()
      response.setHeader(
        'Cache-Control',
        'public, max-age=0, s-maxage=15, stale-while-revalidate=30'
      )
      response.status(200).json(present(body))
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
    console.error('status-feed: %s reading %s, holding the last reading', reason, UPSTREAM, last)
    // Not cached at the edge, so the next visitor can get a fresh reading.
    response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=0, must-revalidate')
    response.status(200).json(present(held))
    return
  }

  console.error('status-feed: %s reading %s', reason, UPSTREAM, last)
  response
    .status(502)
    .json({ error: 'The status feed could not be read just now. It refreshes on its own.' })
}
