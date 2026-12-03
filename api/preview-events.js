/**
 * Takes tracker batches from preview sites. Scanner and automated traffic is dropped here;
 * preview_track() in the database drops the studio's own visits. The caller's address is never stored.
 * Always answers 204 so a probing scanner learns nothing.
 */
import { connect } from '../lib/services/db/DBClientService.js'
import { UUID_PATTERN } from '../lib/utils/db/FieldUtility.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import { judgeVisit } from '../lib/utils/outreach/ScannerUtility.js'

// Batch limits: characters, then events.
const MAX_BODY = 48 * 1024
const MAX_EVENTS = 200

export const EVENT_TYPES = new Set([
  'page',
  'scroll',
  'section',
  'click',
  'hover',
  'rage',
  'dead',
  'focus',
  'blur',
  'submit',
  'idle',
  'hidden',
  'end',
])

const SLUG = /^[a-z0-9-]{2,63}$/
const TEMPLATE = /^[a-z]{2,24}$/

// The tracker sends every ten seconds plus on tab hide or page change; 30/min allows a fast reader.
const batches = callerWindow({ limit: 30, windowMs: 60 * 1000 })

// Caches the person-or-scanner verdict per address and agent; cleared whole when full.
const judged = new Map()
const JUDGED_MAX = 500

async function fromPerson(address, agent) {
  const key = `${address} ${agent}`
  if (!judged.has(key)) {
    if (judged.size >= JUDGED_MAX) judged.clear()
    const visit = await judgeVisit(address, agent)
    judged.set(key, !visit.scanner && !visit.automated)
  }
  return judged.get(key)
}

const text = (value, n) => (typeof value === 'string' ? value.slice(0, n) : undefined)
const number = value => (Number.isFinite(value) ? Math.round(value) : undefined)

/** Returns the batch with only known fields, each cut to length, or null when it is not a batch. */
export function cleanBatch(body) {
  if (!body || typeof body !== 'object') return null
  const { slug, template, sid, vid, path = '', ctx = {}, ev } = body
  if (!SLUG.test(slug ?? '') || !TEMPLATE.test(template ?? '')) return null
  if (!UUID_PATTERN.test(sid ?? '') || !UUID_PATTERN.test(vid ?? '')) return null
  if (!Array.isArray(ev) || !ev.length) return null
  const events = ev
    .slice(0, MAX_EVENTS)
    .filter(event => event && EVENT_TYPES.has(event.t))
    .map(event => ({
      t: event.t,
      at: number(event.at),
      path: text(event.path, 120),
      name: text(event.name, 80),
      target: text(event.target, 200),
      kind: text(event.kind, 16),
      value: number(event.value),
    }))
  if (!events.length) return null
  const utm =
    ctx.utm && typeof ctx.utm === 'object' && !Array.isArray(ctx.utm)
      ? Object.fromEntries(
          Object.entries(ctx.utm)
            .filter(([key, value]) => /^utm_[a-z_]{1,16}$/.test(key) && typeof value === 'string')
            .slice(0, 6)
            .map(([key, value]) => [key, value.slice(0, 60)])
        )
      : null
  return {
    slug,
    template,
    sid: sid.toLowerCase(),
    vid: vid.toLowerCase(),
    path: text(path, 120) ?? '',
    ctx: {
      device: text(ctx.device, 16),
      os: text(ctx.os, 24),
      browser: text(ctx.browser, 24),
      viewport: text(ctx.viewport, 16),
      referrer: text(ctx.referrer, 200),
      source: text(ctx.source, 64),
      utm: utm && Object.keys(utm).length ? utm : null,
    },
    ev: events,
  }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    response.status(405).end()
    return
  }
  response.setHeader('Cache-Control', 'no-store')

  const address = callerAddress(request)
  if (!batches.allows(address)) {
    response.status(429).end()
    return
  }

  const raw = typeof request.body === 'string' ? request.body : JSON.stringify(request.body ?? '')
  if (raw.length > MAX_BODY) {
    response.status(413).end()
    return
  }
  const batch = cleanBatch(readBody(request))
  if (!batch) {
    response.status(204).end()
    return
  }

  const connected = connect()
  const agent = String(request.headers['user-agent'] ?? '').slice(0, 400)
  if (!connected || !(await fromPerson(address, agent))) {
    response.status(204).end()
    return
  }
  const { error } = await connected.db.rpc('preview_track', {
    p_forwarded: address,
    p_batch: batch,
  })
  if (error) console.error('preview events: %s', error.message)
  response.status(204).end()
}
