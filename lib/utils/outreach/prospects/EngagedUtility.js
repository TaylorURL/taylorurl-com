/**
 * Finds businesses that engaged with email (repeat opens, preview-site visits, or a typed reply) so the Call List rings them first.
 * Imported by the console page, so keep it to strings and pure functions.
 */

/** Opens this soon after a send are mail scanners or image proxies, not people. */
export const MACHINE_WINDOW_MS = 10 * 60 * 1000

export const OPENS_TO_CALL = 2

export const OPEN_LOOKBACK_DAYS = 30

/** Characters. */
export const REPLY_SHOWN = 400

/** Preview visits this soon after a send are link checkers, not people. */
export const SITE_MACHINE_WINDOW_MS = 2 * 60 * 1000

/** `scroll` is earned in full only for reading to the bottom; `button` is the site's Call, Email and booking buttons. */
export const SITE_POINTS = {
  visit: 2,
  minute: 1,
  page: 1,
  scroll: 1,
  click: 0.5,
  button: 2,
  claim: 20,
  submit: 5,
}

/** Past this, the tab was left open rather than read. */
export const VISIT_MINUTES_MAX = 10

export const CLAIM_LABEL = 'Make It Yours'

/** Any one of these marks a reply as an auto-responder. */
const AUTOMATIC = [
  /\byou(?:'|’)?ve reached\b|\byou have reached\b/i,
  /\bafter[- ]hours\b/i,
  /\bwe(?: have|(?:'|’)ve) received your (?:e-?mail|message|inquiry|request)\b/i,
  /\bthank you for choosing\b/i,
  /\btype your reply above this line\b/i,
  /\bout of (?:the )?office\b/i,
  /\bthis (?:mailbox|inbox|address) is (?:not monitored|unattended)\b/i,
  /\bdo not reply to this (?:e-?mail|message)\b/i,
  /\bthis is an automated\b/i,
]

/** People write these too, so they count only in pairs. */
const AUTOMATIC_TOGETHER = [
  /\bthank(?:s| you) (?:so much )?for (?:contacting|reaching out)\b/i,
  /\b(?:get back to you|respond to you|reply to you) (?:as soon as possible|shortly|within)\b/i,
  /\b(?:during|outside(?: of)?|normal|regular) business hours\b/i,
]

export function looksAutomatic(subject, body) {
  const text = `${subject ?? ''}\n${body ?? ''}`
  if (AUTOMATIC.some(pattern => pattern.test(text))) return true
  return AUTOMATIC_TOGETHER.filter(pattern => pattern.test(text)).length >= 2
}

const instant = value => Date.parse(value ?? '')

/**
 * Opens by a person: only first and latest fetch times are stored, so an early first fetch costs one count.
 * @param {{sent_at?: string|null, opened_at?: string|null, last_open_at?: string|null,
 *   open_count?: number|null}} message A row of `outreach_messages`.
 */
export function personOpens(message) {
  const count = Math.max(0, Math.round(Number(message?.open_count) || 0))
  if (!count) return 0
  const sent = instant(message?.sent_at)
  if (!Number.isFinite(sent)) return count
  const early = at => Number.isFinite(at) && at - sent <= MACHINE_WINDOW_MS
  if (early(instant(message?.last_open_at ?? message?.opened_at))) return 0
  if (early(instant(message?.opened_at))) return Math.max(1, count - 1)
  return count
}

function later(one, two) {
  if (!one) return two ?? null
  if (!two) return one
  return instant(two) > instant(one) ? two : one
}

const whole = value => Math.max(0, Math.round(Number(value) || 0))

/**
 * Shared with lib/utils/outreach/FunnelUtility.js so both agree on which visits are link checkers.
 * @param {Array<string|null>} sends When each letter to the business went.
 * @returns {(began: number) => boolean}
 */
export function tooSoonAfter(sends = []) {
  const sent = sends.map(instant).filter(Number.isFinite)
  return began => sent.some(one => began >= one && began - one <= SITE_MACHINE_WINDOW_MS)
}

/** Milliseconds on screen; falls back to first-to-latest batch while the visit is still open. */
export function visitMs(session) {
  const began = instant(session?.started_at)
  const seen = instant(session?.last_seen_at)
  return (
    whole(session?.active_ms) ||
    (Number.isFinite(seen) && Number.isFinite(began) ? Math.max(0, seen - began) : 0)
  )
}

/**
 * Totals a person's preview-site activity across visits, or null when no person has visited.
 * @param {Array<{started_at: string, last_seen_at?: string|null, pages?: number,
 *   active_ms?: number, max_scroll?: number, clicks?: number, calls?: number,
 *   emails?: number, ctas?: number, form_submits?: number, claims?: number}>} sessions
 *   Rows of `preview_sessions`, each with `claims`, its taps on Make It Yours.
 * @param {Array<string|null>} sends When each letter to the business went.
 * @returns {{visits: number, minutes: number, pages: number, scroll: number,
 *   clicks: number, buttons: number, claimed: boolean, submitted: boolean,
 *   last_visit_at: string, points: number}|null} `clicks` are the ones on
 *   anything but a button, which `buttons` and `claimed` say apart.
 */
export function siteActivity(sessions = [], sends = []) {
  const machine = tooSoonAfter(sends)
  const site = {
    visits: 0,
    minutes: 0,
    pages: 0,
    scroll: 0,
    clicks: 0,
    buttons: 0,
    claims: 0,
    submits: 0,
    last: null,
    points: 0,
  }
  for (const session of sessions) {
    const began = instant(session?.started_at)
    if (!Number.isFinite(began) || machine(began)) continue
    const minutes = visitMs(session) / 60_000
    const pages = Math.max(1, whole(session.pages))
    const scroll = Math.min(100, whole(session.max_scroll))
    const clicks = whole(session.clicks)
    const claims = whole(session.claims)
    const buttons =
      whole(session.calls) + whole(session.emails) + Math.max(0, whole(session.ctas) - claims)
    const submits = whole(session.form_submits)

    site.visits += 1
    site.minutes += minutes
    site.pages += pages
    site.scroll = Math.max(site.scroll, scroll)
    site.clicks += clicks
    site.buttons += buttons
    site.claims += claims
    site.submits += submits
    site.last = later(site.last, session.last_seen_at ?? session.started_at)
    site.points +=
      SITE_POINTS.visit +
      SITE_POINTS.minute * Math.min(minutes, VISIT_MINUTES_MAX) +
      SITE_POINTS.page * (pages - 1) +
      (SITE_POINTS.scroll * scroll) / 100 +
      SITE_POINTS.click * clicks +
      SITE_POINTS.button * buttons +
      SITE_POINTS.claim * claims +
      SITE_POINTS.submit * submits
  }
  if (!site.visits) return null
  return {
    visits: site.visits,
    minutes: Math.round(site.minutes * 10) / 10,
    pages: site.pages,
    scroll: site.scroll,
    clicks: Math.max(0, site.clicks - site.buttons - site.claims),
    buttons: site.buttons,
    claimed: site.claims > 0,
    submitted: site.submits > 0,
    last_visit_at: site.last,
    points: Math.round(site.points * 10) / 10,
  }
}

function excerpt(text) {
  const said = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!said) return null
  return said.length > REPLY_SHOWN ? `${said.slice(0, REPLY_SHOWN - 1).trimEnd()}…` : said
}

/**
 * Returns null when nothing says to ring first; a call made after `at` has already handled it.
 * @param {{messages?: object[], repliedAt?: string|null, reply?: string|null,
 *   site?: object|null}} mail Its outbound messages, when it wrote back and
 *   what it said, where it did, and what it did on its preview site
 *   (`siteActivity`).
 * @returns {{opens: number, last_open_at: string|null, replied_at: string|null,
 *   reply: string|null, site: object|null, at: string}|null}
 */
export function engagementOf({ messages = [], repliedAt = null, reply = null, site = null } = {}) {
  let opens = 0
  let lastOpen = null
  for (const message of messages) {
    const counted = personOpens(message)
    if (!counted) continue
    opens += counted
    lastOpen = later(lastOpen, message.last_open_at ?? message.opened_at ?? null)
  }
  const opened = opens >= OPENS_TO_CALL
  const visited = site?.visits > 0 ? site : null
  if (!repliedAt && !opened && !visited) return null
  return {
    opens,
    last_open_at: opened ? lastOpen : null,
    replied_at: repliedAt ?? null,
    reply: repliedAt ? excerpt(reply) : null,
    site: visited,
    at: later(later(repliedAt ?? null, opened ? lastOpen : null), visited?.last_visit_at ?? null),
  }
}

/** Replies first, then more preview-site points, then most recent. */
export function byEngagement(one, two) {
  const a = one?.engaged ?? one
  const b = two?.engaged ?? two
  if (Boolean(a?.replied_at) !== Boolean(b?.replied_at)) return a?.replied_at ? -1 : 1
  const looked = (b?.site?.points ?? 0) - (a?.site?.points ?? 0)
  if (looked) return looked
  return instant(b?.at) - instant(a?.at)
}

function listed(parts) {
  if (parts.length < 2) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

const times = count => (count === 1 ? '' : ` ${count} times`)

/** A preview visit implies the email was opened, even if the tracking image never loaded. */
export function engagedWords(engaged) {
  if (!engaged) return null
  const parts = []
  const site = engaged.site?.visits > 0 ? engaged.site : null
  const opened = engaged.opens >= OPENS_TO_CALL
  if (engaged.replied_at) parts.push(opened || site ? 'replied' : 'replied to your email')
  if (opened) parts.push(`opened your emails ${engaged.opens} times`)
  else if (site && !engaged.replied_at) parts.push('opened your email')
  if (site) parts.push(`visited the preview site${times(site.visits)}`)
  if (!parts.length) return null
  const said = listed(parts)
  return said[0].toUpperCase() + said.slice(1)
}

function minutesSaid(minutes) {
  if (!(minutes >= 1)) return 'under a minute'
  return `${Math.round(minutes)} min`
}

export function siteWords(site) {
  if (!site?.visits) return null
  const said = [
    site.visits === 1
      ? `1 visit, ${minutesSaid(site.minutes)}`
      : `${site.visits} visits, ${minutesSaid(site.minutes)} in all`,
  ]
  if (site.pages > site.visits) said.push(`${site.pages} pages`)
  if (site.scroll >= 100) said.push('read to the bottom')
  else if (site.scroll > 0) said.push(`read ${site.scroll}% of the way down`)
  if (site.clicks) said.push(site.clicks === 1 ? '1 click' : `${site.clicks} clicks`)
  if (site.buttons)
    said.push(site.buttons === 1 ? 'tapped a button' : `tapped ${site.buttons} buttons`)
  if (site.submitted) said.push('filled in the form')
  if (site.claimed) said.push(`tapped ${CLAIM_LABEL}`)
  return said.join(' · ')
}
