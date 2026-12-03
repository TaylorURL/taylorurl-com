/**
 * Speed Check: POST { site, email, campaign?, referrer? } streams NDJSON, one line per stage,
 * then the reading, because a report takes most of a minute. Uses the same scoring as outreach.
 * Rate limits are counted in the database, since one instance's memory is not a real limit.
 * Writes a speed_checks row before work starts, files a prospect and lead, and notifies the studio.
 */
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { countOf } from '../lib/services/db/RowService.js'
import { callerAddress, callerHash, callerWindow } from '../lib/utils/http/RateUtility.js'
import { target } from '../lib/utils/http/TargetUtility.js'
import { connect } from '../lib/services/db/DBClientService.js'
import { measure, reading } from '../lib/services/outreach/audit/PagespeedService.js'
import { bandOf } from '../lib/utils/outreach/audit/BandUtility.js'
import { ensureShot } from '../lib/services/outreach/audit/ShotService.js'
import { framesOf, keepFilmstrip } from '../lib/services/speed-check/FilmstripService.js'
import { suppressed } from '../lib/services/outreach/sending/QueueService.js'
import { bridge } from '../lib/services/outreach/prospects/BridgeService.js'
import { loadHeldDomains } from '../lib/utils/outreach/prospects/ExclusionUtility.js'
import { SOURCES, arrivalFrom, keepLead } from '../lib/services/leads/LeadSpineService.js'
import { replyAddressFor } from '../lib/utils/leads/RelayUtility.js'
import { sendNotice, notice } from '../lib/services/mail/NoticeService.js'
import {
  DAY_MS,
  HOUR_MS,
  overCeiling,
  readEmail,
  readingFor,
  stillFresh,
} from '../lib/utils/speed-check/ReadingUtility.js'

// Room for two Google page loads, one retry on a Google failure, and the screenshot.
export const config = { maxDuration: 180 }

// Covers every report attempt, retries included.
const REPORT_BUDGET_MS = 125_000

const SHOT_BUDGET_MS = 25_000

const REACH_TIMEOUT_MS = 8000

const RESEND_API_KEY = process.env.RESEND_API_KEY || ''

const USER_AGENT =
  'Mozilla/5.0 (compatible; TaylorURLTools/1.0; +https://www.taylorurl.com/speed-check)'

// In-memory limit in front of the database count, so a script never reaches the database.
const BURST = callerWindow({ limit: 6, windowMs: 10 * 60 * 1000 })

function countSince(db, from, narrow) {
  let query = db
    .from('speed_checks')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', new Date(from).toISOString())
  if (narrow) query = query.eq(narrow.column, narrow.value)
  return countOf(query)
}

// Any HTTP status counts as answering: bot filters refuse this request but still serve Google.
async function answers(url) {
  try {
    const probe = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(REACH_TIMEOUT_MS),
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,*/*' },
    })
    await probe.body?.cancel().catch(() => {})
    return true
  } catch {
    return false
  }
}

function say(response, payload) {
  response.write(`${JSON.stringify(payload)}\n`)
}

// The screenshot runs after the report so a slow screenshot can never cost the visitor the score.
async function takeReading(db, row, url, response) {
  say(response, { stage: 'measuring' })
  const report = await measure(url.toString(), { budgetMs: REPORT_BUDGET_MS })
  const measured = reading(report)

  say(response, { stage: 'capturing' })
  const [shot, filmstrip] = await Promise.all([
    ensureShot(db, { id: row.id, website: url.toString() }, { budgetMs: SHOT_BUDGET_MS }),
    keepFilmstrip(db, framesOf(report)),
  ])

  return {
    status: 'done',
    finished_at: new Date().toISOString(),
    score: measured.scores.audit_score,
    accessibility_score: measured.scores.accessibility_score,
    best_practices_score: measured.scores.best_practices_score,
    seo_score: measured.scores.seo_score,
    band: bandOf(measured.scores.audit_score),
    audit_raw: measured.raw,
    shot_url: shot,
    filmstrip,
  }
}

/**
 * Builds the studio's notice for a finished check; Reply-To goes through the lead's relay address.
 * @param {object} check The row as it stands once the reading is written.
 * @param {{id: string}|null} [lead] The lead whose relay address goes in Reply-To.
 * @returns {{subject: string, text: string, html: string, replyTo: string}}
 */
export function speedCheckNotice(check, lead = null) {
  const rows = [
    ['Email', check.email],
    ['Site', check.site],
    ['Mobile score', check.score == null ? 'Not read' : String(check.score)],
    ['Band', check.band || 'Not read'],
    ['On the suppression list', check.suppressed ? 'Yes' : 'No'],
  ]
  // Without this row a failed check would look like one that scored nothing.
  if (check.fault) rows.push(['Did not finish', check.fault])

  const drawn = notice({
    label: 'Speed Check',
    subject: check.fault
      ? `Speed Check from ${check.host} did not finish`
      : `Speed Check from ${check.host}`,
    rows,
    replyTo: check.email,
  })
  return { ...drawn, replyTo: replyAddressFor({ id: lead?.id, name: check.host }, check.email) }
}

// Logs failures instead of throwing: the reading is already stored and shown. No mail key sends nothing.
async function announce(check, lead) {
  if (!RESEND_API_KEY) return

  try {
    await sendNotice(speedCheckNotice(check, lead), RESEND_API_KEY)
  } catch (cause) {
    console.error('speed-check: notifying: %s', cause.message)
  }
}

// Never throws: a lost prospect is better than turning the visitor's shown reading into an error.
async function enlist(db, check) {
  try {
    await bridge(db, check)
  } catch (cause) {
    console.error('speed-check: filing: %s', cause?.message)
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    response.status(405).json({ error: 'Send this as a POST.' })
    return
  }

  const clients = connect()
  if (!clients) {
    response.status(503).json({ error: 'The check is not available right now.' })
    return
  }
  const { db } = clients

  // The email checks refuse to run until the held-domain list is loaded.
  if (!(await loadHeldDomains(db))) {
    response.status(503).json({ error: 'The check is not available right now.' })
    return
  }

  const address = callerAddress(request)
  if (!BURST.allows(address)) {
    response.setHeader('Retry-After', String(BURST.windowMs / 1000))
    response.status(429).json({ error: 'Too many checks from this connection. Try again later.' })
    return
  }

  const body = readBody(request)
  const chosen = target(body.site)
  if (chosen.fault) {
    response.status(400).json({ error: chosen.fault })
    return
  }
  const asked = readEmail(body.email)
  if (asked.fault) {
    response.status(400).json({ error: asked.fault })
    return
  }

  const { url } = chosen
  const { email } = asked
  const host = url.hostname.toLowerCase()
  const arrival = arrivalFrom({ campaign: body.campaign, referrer: body.referrer })
  const caller = callerHash(address, process.env.SPEED_CHECK_PEPPER || process.env.CRON_SECRET)
  const now = Date.now()

  let fresh = null
  try {
    const [callerHour, callerDay, emailDay, day] = await Promise.all([
      caller ? countSince(db, now - HOUR_MS, { column: 'caller_hash', value: caller }) : 0,
      caller ? countSince(db, now - DAY_MS, { column: 'caller_hash', value: caller }) : 0,
      countSince(db, now - DAY_MS, { column: 'email', value: email }),
      countSince(db, now - DAY_MS, null),
    ])

    const full = overCeiling({ callerHour, callerDay, emailDay, day })
    if (full) {
      response.setHeader('Retry-After', String(HOUR_MS / 1000))
      response.status(429).json({ error: full })
      return
    }

    // Reuse a recent reading of this host to save Google quota.
    const { data: recent } = await db
      .from('speed_checks')
      .select(
        'id, status, created_at, score, accessibility_score, best_practices_score, seo_score, band, audit_raw, shot_url, filmstrip'
      )
      .eq('host', host)
      .eq('status', 'done')
      .order('created_at', { ascending: false })
      .limit(1)
    if (stillFresh(recent?.[0], now)) fresh = recent[0]
  } catch (cause) {
    console.error('speed-check: counting: %s', cause.message)
    response.status(503).json({ error: 'The check is not available right now.' })
    return
  }

  const held = await suppressed(db, [email]).catch(() => new Set())

  const opened = {
    email,
    site: url.toString(),
    host,
    status: 'running',
    caller_hash: caller,
    suppressed: held.has(email),
    campaign: arrival.campaign,
    referrer: arrival.referrer,
  }
  const { data: row, error: openError } = await db
    .from('speed_checks')
    .insert(opened)
    .select('id, created_at')
    .single()
  if (openError) {
    console.error('speed-check: opening: %s', openError.message)
    response.status(503).json({ error: 'The check is not available right now.' })
    return
  }

  // Source is always the speed check; the post that sent them goes in campaign and referrer.
  const lead = await keepLead(
    {
      source: SOURCES.speedCheck,
      ref: row.id,
      email,
      website: url.toString(),
      note: `Ran a speed check on ${host}`,
      campaign: arrival.campaign,
      referrer: arrival.referrer,
    },
    db
  )

  // Every refusal has been checked, so the status is final before streaming starts.
  response.status(200)
  response.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  response.setHeader('Cache-Control', 'private, no-store')
  response.setHeader('X-Accel-Buffering', 'no')

  try {
    let settled
    if (fresh) {
      settled = {
        status: 'done',
        finished_at: new Date().toISOString(),
        score: fresh.score,
        accessibility_score: fresh.accessibility_score,
        best_practices_score: fresh.best_practices_score,
        seo_score: fresh.seo_score,
        band: fresh.band,
        audit_raw: fresh.audit_raw,
        shot_url: fresh.shot_url,
        filmstrip: fresh.filmstrip ?? null,
        reused_from: fresh.id,
      }
    } else {
      say(response, { stage: 'reaching' })
      if (!(await answers(url))) {
        await db
          .from('speed_checks')
          .update({
            status: 'failed',
            finished_at: new Date().toISOString(),
            fault: 'the address did not answer',
          })
          .eq('id', row.id)
        say(response, {
          fault: 'Nothing answered at that address. Check the spelling and try again.',
        })
        response.end()
        return
      }
      settled = await takeReading(db, row, url, response)
    }

    const { error: closeError } = await db.from('speed_checks').update(settled).eq('id', row.id)
    if (closeError) throw new Error(closeError.message)

    const check = { ...opened, ...settled, id: row.id, created_at: row.created_at }
    say(response, { result: readingFor(check) })

    // Run before response.end(): the platform may stop the function once the response ends.
    await enlist(db, check)
    await announce(check, lead)
    response.end()
  } catch (cause) {
    console.error('speed-check: %s: %s', host, cause.message)
    const fault = cause.message.slice(0, 300)
    await db
      .from('speed_checks')
      .update({
        status: 'failed',
        finished_at: new Date().toISOString(),
        fault,
      })
      .eq('id', row.id)
      .then(
        () => {},
        () => {}
      )
    await announce({ ...opened, status: 'failed', fault }, lead)
    say(response, { fault: 'The reading did not come back. Try again in a few minutes.' })
    response.end()
  }
}
