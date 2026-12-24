import { coalesced } from '../lib/utils/http/CoalesceUtility.js'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
// Proxies the console's analytics polls to the collector, which checks the session itself.
// Identical polls are coalesced, keyed on the session so one account's figures never reach another.

const UPSTREAM =
  process.env.ANALYTICS_SUMMARY_URL ||
  'https://gujgtjqqurildqurpffh.supabase.co/functions/v1/analytics-summary'
const TIMEOUT_MS = 8000

// Shorter than the fastest poll (30 s), so figures are never staler than asked for.
// Live holds nothing: it is re-asked right after a visitor signal and must not get an older answer.
const HELD_MS = 3000
const LIVE_HELD_MS = 0

const VIEWS = new Set(['live', 'live-history', 'overview', 'site'])

// Parses the body here because callers sharing one read share the answer, and a body reads only once.
async function askCollector(url, authorization) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const upstream = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', Authorization: authorization },
    })
    const payload = await upstream.json().catch(() => null)
    return { status: upstream.status, ok: upstream.ok, payload }
  } finally {
    clearTimeout(timer)
  }
}

const collector = coalesced(HELD_MS, askCollector)
const liveCollector = coalesced(LIVE_HELD_MS, askCollector)

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  const authorization = request.headers.authorization || ''
  if (!authorization.startsWith('Bearer ')) {
    response.status(401).json({ error: 'not authorized' })
    return
  }

  const { view = 'overview', days, site, sites, path, minutes } = request.query
  if (!VIEWS.has(view)) {
    response.status(400).json({ error: 'unknown view' })
    return
  }

  const url = new URL(UPSTREAM)
  url.searchParams.set('view', view)
  if (days) url.searchParams.set('days', days)
  if (site) url.searchParams.set('site', site)
  // sites may come comma-joined or as a repeated parameter; the collector reads comma-joined.
  if (sites) url.searchParams.set('sites', Array.isArray(sites) ? sites.join(',') : sites)
  if (path) url.searchParams.set('path', path)
  if (minutes) url.searchParams.set('minutes', minutes)

  try {
    const ask = view === 'live' ? liveCollector : collector
    const answer = await ask(`${authorization}\n${url}`, url, authorization)

    // Pass refusals through: a 502 would make the console retry a request that can never succeed.
    if (answer.status === 401 || answer.status === 403) {
      response.status(answer.status).json(answer.payload || { error: 'not authorized' })
      return
    }

    if (!answer.ok) {
      console.error('analytics: the collector answered %s for view %s', answer.status, view)
      response
        .status(502)
        .json({ error: 'The traffic figures could not be read just now. Try again shortly.' })
      return
    }

    // Never cache in shared layers: an authorised response could be served to someone else.
    response.setHeader('Cache-Control', 'private, no-store')
    response.status(200).json(answer.payload)
  } catch (cause) {
    // 504, not 502: a timeout is routine and the console rides over it, while a bad answer is a fault.
    console.error('analytics: the collector did not answer for view %s', view, cause)
    response
      .status(504)
      .json({ error: 'The traffic figures could not be read just now. Try again shortly.' })
  }
}
