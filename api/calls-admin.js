// The owner's call list (admin only). GET returns engaged, due, never-called rows and front-desk waits,
// plus today's count; POST records one call. Scoring runs here so the page and the check share one module.
// Slow-moving reads are cached a few minutes per instance; calls and drawn rows are read fresh so opt-outs never show.

import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { authorizeAdmin, connect } from '../lib/services/db/DBClientService.js'
import { countOf, readAll, tableMissing } from '../lib/services/db/RowService.js'
import { field, uuid } from '../lib/utils/db/FieldUtility.js'
import { SOURCES, SPINE, keepLead } from '../lib/services/leads/LeadSpineService.js'
import { dayIn, instantOf } from '../lib/utils/time/ZoneUtility.js'
import {
  DAILY_CALL_GOAL,
  FRONT_DESK,
  NEW_BUSINESS_SOURCE,
  OFFERED_OUTCOMES,
  PAST_CALLING,
  callMakesLead,
  defaultCallbackAt,
  dialHref,
  interestIn,
  isCallable,
  isNewBusiness,
  isRingable,
  outcomeAsksOwner,
  outcomeEnds,
  outcomeFilesPipeline,
  outcomeTakesCallback,
} from '../lib/utils/outreach/prospects/CallUtility.js'
import {
  OPEN_LOOKBACK_DAYS,
  byEngagement,
  engagementOf,
  looksAutomatic,
  siteActivity,
} from '../lib/utils/outreach/prospects/EngagedUtility.js'
import { newText, readAutoReply, readOptOut } from '../lib/utils/outreach/sending/ReplyUtility.js'
import {
  atFrontDesk,
  byOwnerDue,
  byScore,
  indexOf,
  kept,
  phoneKey,
  reasonsFor,
  spokenNumber,
  tradeMedians,
} from '../lib/utils/outreach/prospects/CallListUtility.js'
import {
  factsOf,
  numbersOf,
  ownerDigits,
  scoreOf,
} from '../lib/utils/outreach/prospects/CallScoreUtility.js'
import {
  SOCIAL_LOOKBACK_DAYS,
  engageBackOf,
  socialHistoryOf,
} from '../lib/utils/outreach/prospects/SocialUtility.js'
import { companiesOf } from '../lib/utils/outreach/prospects/CompanyUtility.js'
import { bareHost, hostOf } from '../lib/utils/outreach/prospects/PlatformUtility.js'
import {
  listingPhotos,
  photoAddresses,
} from '../lib/services/outreach/prospects/PlacePhotoService.js'

const PROSPECTS = 'outreach_prospects'
const CALLS = 'outreach_calls'
const MESSAGES = 'outreach_messages'
const VISITS = 'preview_sessions'
const VISIT_EVENTS = 'preview_events'
const NEW_LEADS = 'new_business_leads'
const METRICS = 'call_trade_metrics'
const SOCIAL = 'outreach_social_actions'
const FACEBOOK_PAGES = 'outreach_prospect_facebook_pages'

/** Also reads a listing's photos. */
const PLACES_KEY = process.env.GOOGLE_PLACES_API_KEY || ''

/** Never-called businesses per page, after the rules. */
const PAGE_TAKE = 100

/** About 4,000 rows qualify today. */
const SET_MAX = 6000

const DETAIL = [
  'id',
  'name',
  'phone',
  'address',
  'town',
  'trade',
  'website',
  'site_kind',
  'stage',
  'source',
  'source_ref',
  'rating',
  'rating_count',
  'business_status',
  'skip_reason',
  'email',
  'audit_score',
  'call_due_at',
  'call_due_reason',
  'replied_at',
  'owner_name',
  'owner_phone',
  'owner_source',
  'owner_name_confirmed',
  'owner_phone_confirmed',
  'owner_phone_source',
  'place_type',
  'registered_on',
  'officer_count',
].join(', ')

/** Read for every listing: chain, shared-number, trade-share and company grouping come from these. */
const LISTING = [
  'id',
  'name',
  'phone',
  'town',
  'trade',
  'site_kind',
  'website',
  'address',
  'source',
  'place_type',
  'registered_on',
  'officer_count',
].join(', ')

const OPEN_COLUMNS = 'id, prospect_id, sent_at, opened_at, last_open_at, open_count'

const VISIT_COLUMNS =
  'id, prospect_id, started_at, last_seen_at, pages, active_ms, max_scroll, clicks, calls, emails, ctas, form_submits'

/** The tracker's event kind for a Make It Yours tap. */
const CLAIM_KIND = 'claim'

const REPLY_COLUMNS = 'id, prospect_id, subject, body_text, created_at'

const LEAD_STANDING = 'source_ref, dismissed_at, bought_at'

const CALL_COLUMNS = 'id, prospect_id, outcome, note, callback_at, called_at'

const SOCIAL_COLUMNS = [
  'id',
  'prospect_id',
  'direction',
  'action_type',
  'status',
  'interest',
  'acted_at',
  'exact_text',
  'summary',
  'reaction_kind',
  'page_url',
  'source_url',
  'group_name',
  'notes',
].join(', ')

/** Ranking reads the whole table, so the words are left out. */
const ENGAGED_BACK_COLUMNS = 'id, prospect_id, direction, action_type, status, interest, acted_at'

const PAGE_COLUMNS =
  'prospect_id, page_url, page_id, page_name, verification, verified_at, found_at_url, notes, created_at'

/** Well above the few rows the social routine writes per quarter. */
const SOCIAL_SET_MAX = 20_000

/** Newest first, so the cap drops the oldest rows, the same ones the card drops. */
const SOCIAL_ROWS_AT_ONCE = 2000

const TALLY_COLUMNS =
  'id, prospect_id, outcome, interested, callback_at, called_at, outreach_prospects(phone, trade)'

/** Keeps the request URL short. */
const IDS_AT_ONCE = 100

const INDEX_KEPT_MS = 30 * 60 * 1000

const POOL_KEPT_MS = 10 * 60 * 1000

const NOTE_MAX = 2000

const OWNER_NAME_MAX = 120

/** About a year; later call backs are refused. */
const CALLBACK_MAX_DAYS = 365

const LIST_UNREAD = 'The call list could not be read. Try again in a moment.'

const NOT_RECORDED = 'That call could not be saved. Try again in a moment.'

const PHOTOS_UNREAD = 'The photos did not load.'

/** Owner-uploaded photos rarely change and Place Details calls are limited. URLs are not kept: Google signs them and they expire. */
const PHOTOS_KEPT_MS = 30 * 24 * 60 * 60 * 1000

/** A missing table is named outright (the fix is a migration); other errors are logged and `said` is returned. */
function refusal(error, said) {
  if (tableMissing(error)) {
    return { status: 503, body: { error: 'The call list tables are not in this database yet.' } }
  }
  console.error('calls-admin: %s', error?.message || error)
  return { status: 500, body: { error: said } }
}

function pageOf(value) {
  const page = Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(page) && page > 0 ? page : 1
}

function runsOf(values, size) {
  const runs = []
  for (let at = 0; at < values.length; at += size) runs.push(values.slice(at, at + size))
  return runs
}

/** Midnight Central, where the day's count starts. */
export function todayFrom(now = new Date()) {
  return instantOf(dayIn(now))
}

export function tomorrowFrom(now = new Date()) {
  const [year, month, day] = dayIn(now).split('-').map(Number)
  const next = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10)
  return instantOf(next)
}

async function callsFor(db, ids) {
  const held = new Map(ids.map(id => [id, []]))
  const runs = await Promise.all(
    runsOf(ids, IDS_AT_ONCE).map(async run => {
      const { data, error } = await db
        .from(CALLS)
        .select(CALL_COLUMNS)
        .in('prospect_id', run)
        .order('called_at', { ascending: false })
      if (error) throw error
      return data || []
    })
  )
  for (const call of runs.flat()) held.get(call.prospect_id)?.push(call)
  return held
}

/** Missing social tables read as no history, silently (deploy ahead of migration); other errors are logged. */
async function socialOrNone(read, what) {
  try {
    return await read()
  } catch (cause) {
    if (!tableMissing(cause)) {
      console.error('calls-admin: %s did not come back: %s', what, cause?.message || cause)
    }
    return null
  }
}

/** Read for the whole table, not the page, because ranking uses it: a company that wrote back must rise before anyone scrolls. */
async function engagedBackBy(db, now) {
  const since = new Date(now.getTime() - SOCIAL_LOOKBACK_DAYS * 86_400_000).toISOString()
  const { rows } = await readAll(
    () =>
      db
        .from(SOCIAL)
        .select(ENGAGED_BACK_COLUMNS, { count: 'exact' })
        .eq('direction', 'inbound')
        .eq('status', 'confirmed')
        .gte('acted_at', since)
        .order('id'),
    { max: SOCIAL_SET_MAX }
  )
  const own = new Map()
  for (const row of rows) {
    if (!own.has(row.prospect_id)) own.set(row.prospect_id, [])
    own.get(row.prospect_id).push(row)
  }
  const found = new Map()
  for (const [id, moves] of own) {
    const back = engageBackOf(moves, now)
    if (back) found.set(id, back)
  }
  return found
}

/** Only for businesses on screen, since this read carries the message text. */
async function socialFor(db, ids, now) {
  if (!ids.length) return new Map()
  const [actions, pages] = await Promise.all([
    Promise.all(
      runsOf(ids, IDS_AT_ONCE).map(async run => {
        const { data, error } = await db
          .from(SOCIAL)
          .select(SOCIAL_COLUMNS)
          .in('prospect_id', run)
          .order('acted_at', { ascending: false })
          .limit(SOCIAL_ROWS_AT_ONCE)
        if (error) throw error
        return data || []
      })
    ),
    Promise.all(
      runsOf(ids, IDS_AT_ONCE).map(async run => {
        const { data, error } = await db
          .from(FACEBOOK_PAGES)
          .select(PAGE_COLUMNS)
          .in('prospect_id', run)
        if (error) throw error
        return data || []
      })
    ),
  ])
  const held = new Map(ids.map(id => [id, { actions: [], pages: [] }]))
  for (const action of actions.flat()) held.get(action.prospect_id)?.actions.push(action)
  for (const page of pages.flat()) held.get(page.prospect_id)?.pages.push(page)
  const drawn = new Map()
  for (const [id, own] of held) {
    const history = socialHistoryOf({ ...own, now })
    if (history) drawn.set(id, history)
  }
  return drawn
}

async function rowsById(db, ids) {
  const runs = await Promise.all(
    runsOf(ids, IDS_AT_ONCE).map(async run => {
      const { data, error } = await db.from(PROSPECTS).select(DETAIL).in('id', run)
      if (error) throw error
      return data || []
    })
  )
  return runs.flat()
}

/** Cached per instance and client; dropped on failure so the next request retries. */
function heldFor(keptMs, read) {
  let held = null
  return db => {
    if (held?.db === db && Date.now() - held.at < keptMs) return held.read
    const reading = read(db)
    held = { db, at: Date.now(), read: reading }
    reading.catch(() => {
      if (held?.read === reading) held = null
    })
    return reading
  }
}

/** The whole table, not just the callable set: other offices and yards of the same company mostly have sites. */
const listingIndex = heldFor(INDEX_KEPT_MS, db =>
  readAll(() => db.from(PROSPECTS).select(LISTING, { count: 'exact' }).order('id')).then(
    answer => ({ rows: answer.rows, companies: companiesOf(answer.rows) })
  )
)

const callablePool = heldFor(POOL_KEPT_MS, async db => {
  const [listed, metrics, filed] = await Promise.all([
    readAll(
      () =>
        db
          .from(PROSPECTS)
          .select(DETAIL, { count: 'exact' })
          .not('phone', 'is', null)
          .or(`site_kind.in.(none,social),source.eq.${NEW_BUSINESS_SOURCE}`)
          .not('stage', 'in', `(${PAST_CALLING.join(',')})`)
          .order('id'),
      { max: SET_MAX }
    ),
    db.from(METRICS).select('trade, solo_share, avg_sales'),
    readAll(() =>
      db
        .from(NEW_LEADS)
        .select('taxpayer_number, formed_on', { count: 'exact' })
        .not('stage', 'in', '(waiting,gave_up)')
        .order('id')
    ),
  ])
  if (metrics.error) throw metrics.error
  return {
    rows: listed.rows,
    metrics: metrics.data ?? [],
    formed: new Map(filed.rows.map(one => [one.taxpayer_number, one.formed_on])),
  }
})

/** Read fresh: the last call decides whether a business stays on the list. */
async function allCalls(db) {
  const { rows } = await readAll(() =>
    db.from(CALLS).select(TALLY_COLUMNS, { count: 'exact' }).order('id')
  )
  return rows.map(call => ({
    id: call.id,
    prospect_id: call.prospect_id,
    outcome: call.outcome,
    interested: call.interested ?? null,
    callback_at: call.callback_at ?? null,
    called_at: call.called_at ?? null,
    phone: call.outreach_prospects?.phone ?? null,
    trade: call.outreach_prospects?.trade ?? null,
  }))
}

function callsToday(db, now = new Date()) {
  return countOf(
    db
      .from(CALLS)
      .select('id', { count: 'exact', head: true })
      .gte('called_at', todayFrom(now).toISOString())
  )
}

function formedOn(row, formed) {
  return isNewBusiness(row) ? (formed?.get(row.source_ref) ?? null) : null
}

/**
 * Source pages may be one URL, several space-separated, a non-page name, or `call` from a Front Desk call.
 * @returns {Array<{label: string, href: string|null}>|null}
 */
function sourcesOf(text) {
  const seen = new Map()
  for (const token of String(text ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)) {
    if (token.toLowerCase() === 'call') seen.set('a call', { label: 'a call', href: null })
    else if (/^https?:\/\//i.test(token)) {
      const host = hostOf(token)
      if (host && !seen.has(host)) seen.set(host, { label: host, href: token })
    } else {
      const label = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(token) ? bareHost(token) : token
      if (!seen.has(label)) seen.set(label, { label, href: null })
    }
  }
  return seen.size ? [...seen.values()] : null
}

/** Numbers written by a Front Desk call before the column existed fall back to that call. */
function phoneSourceOf(row) {
  return row?.owner_phone_source ?? (row?.owner_source === 'call' ? 'call' : null)
}

function ownerFields(row) {
  const digits = ownerDigits(row)
  const name = String(row?.owner_name ?? '').trim() || null
  return {
    owner_name: name,
    owner_name_confirmed: Boolean(name && row?.owner_name_confirmed === true),
    owner_phone: digits ? spokenNumber(digits) : null,
    owner_phone_confirmed: Boolean(digits && row?.owner_phone_confirmed === true),
    owner_from: name ? sourcesOf(row?.owner_source) : null,
    owner_phone_from: digits ? sourcesOf(phoneSourceOf(row)) : null,
  }
}

/** Dials the owner's number when known, else the listing's. An owner number equal to the main line is not the owner's. */
function shaped(
  row,
  calls,
  { facts, formed, companies, engagedBack, now, due = null, engaged = null } = {}
) {
  const formedDay = formedOn(row, formed)
  const company = companies?.get(row.id) ?? null
  const back = engagedBack?.get(row.id) ?? null
  const score = scoreOf({ ...row, formed_on: formedDay, company, engaged_back: back }, facts, now)
  const last = calls[0] ?? null
  const owner = ownerDigits(row)
  const main = phoneKey(row.phone)
  const others = numbersOf({ ...row, company }).filter(ten => ten !== owner && ten !== main)
  const drawn = {
    id: row.id,
    name: row.name,
    trade: row.trade ?? null,
    town: row.town ?? null,
    address: row.address ?? null,
    phone: row.phone,
    ...ownerFields(row),
    dial: dialHref(owner ?? row.phone),
    other_numbers: others.map(spokenNumber),
    website: row.website ?? null,
    site_kind: row.site_kind ?? null,
    email: row.email ?? null,
    rating: row.rating ?? null,
    rating_count: row.rating_count ?? null,
    business_status: row.business_status ?? null,
    audit_score: row.audit_score ?? null,
    call_due_reason: due?.kind === 'asked' ? (row.call_due_reason ?? null) : null,
    new_business: isNewBusiness(row),
    formed_on: formedDay,
    score: { owner: score.owner, need: score.need, budget: score.budget, total: score.total },
    due,
    engaged,
    engaged_back: back,
    social: null,
    front_desk: !due && last?.outcome === FRONT_DESK ? { at: last.callback_at ?? null } : null,
    calls: calls.map(call => ({
      id: call.id,
      outcome: call.outcome,
      note: call.note ?? null,
      callback_at: call.callback_at ?? null,
      called_at: call.called_at ?? null,
    })),
  }
  drawn.reasons = reasonsFor({ ...row, ...drawn, score })
  return drawn
}

/** Only the newest call's time counts: a later call supersedes an earlier call back. Oldest first. */
async function dueList(db, now) {
  const before = tomorrowFrom(now).toISOString()
  // Compared as instants: the column returns +00:00, so a string compare against Z would fail.
  const sooner = (one, two) => Date.parse(one) < Date.parse(two)
  const [promised, asked] = await Promise.all([
    db
      .from(CALLS)
      .select('prospect_id')
      .not('callback_at', 'is', null)
      .lt('callback_at', before)
      .limit(2000),
    db
      .from(PROSPECTS)
      .select(DETAIL)
      .not('call_due_at', 'is', null)
      .lt('call_due_at', before)
      .limit(500),
  ])
  if (promised.error) throw promised.error
  if (asked.error) throw asked.error

  const chained = new Map((asked.data || []).map(row => [row.id, row]))
  const wanted = [...new Set((promised.data || []).map(one => one.prospect_id))].filter(
    id => !chained.has(id)
  )
  const [read, history] = await Promise.all([
    rowsById(db, wanted),
    callsFor(db, [...new Set([...wanted, ...chained.keys()])]),
  ])

  const due = []
  for (const row of [...chained.values(), ...read]) {
    const calls = history.get(row.id) ?? []
    // Same door as every call: no opt-outs, closed businesses or missing numbers. Already-rung businesses
    // only need the floor, so a booked call back is still owed.
    if (!isCallable(row) && !(calls.length && isRingable(row))) continue
    const last = calls[0] ?? null
    let owed = null
    if (last?.callback_at && sooner(last.callback_at, before) && !outcomeEnds(last.outcome)) {
      owed = { kind: 'callback', at: last.callback_at }
    } else if (
      row.call_due_at &&
      sooner(row.call_due_at, before) &&
      (!last || sooner(last.called_at, row.call_due_at))
    ) {
      owed = { kind: 'asked', at: row.call_due_at }
    }
    if (owed) due.push({ row, calls, owed })
  }
  return due.sort((one, two) => Date.parse(one.owed.at) - Date.parse(two.owed.at))
}

/** Opt-outs and auto-responders are skipped, including ones the mailbox reader missed (`looksAutomatic`). */
async function repliesFor(db, ids) {
  const said = new Map()
  const runs = await Promise.all(
    runsOf(ids, IDS_AT_ONCE).map(async run => {
      const { data, error } = await db
        .from(MESSAGES)
        .select(REPLY_COLUMNS)
        .eq('direction', 'inbound')
        .in('prospect_id', run)
      if (error) throw error
      return data || []
    })
  )
  for (const reply of runs.flat()) {
    const body = String(reply.body_text ?? '')
    if (readOptOut(body).optOut || readAutoReply(reply.subject, body).auto) continue
    if (looksAutomatic(reply.subject, body)) continue
    const held = said.get(reply.prospect_id)
    if (held && Date.parse(held.at) >= Date.parse(reply.created_at)) continue
    said.set(reply.prospect_id, { at: reply.created_at, text: newText(body) || body })
  }
  return said
}

async function standingsFor(db, ids) {
  const held = new Map()
  const runs = await Promise.all(
    runsOf(ids, IDS_AT_ONCE).map(async run => {
      const { data, error } = await db.from(SPINE).select(LEAD_STANDING).in('source_ref', run)
      if (error) throw error
      return data || []
    })
  )
  for (const lead of runs.flat()) {
    const was = held.get(lead.source_ref) ?? { dismissed_at: null, bought_at: null }
    held.set(lead.source_ref, {
      dismissed_at: lead.dismissed_at ?? was.dismissed_at,
      bought_at: lead.bought_at ?? was.bought_at,
    })
  }
  return held
}

/** Send times tell which preview visits came too soon after a letter to be a person. */
async function sendsFor(db, ids) {
  const held = new Map(ids.map(id => [id, []]))
  const runs = await Promise.all(
    runsOf(ids, IDS_AT_ONCE).map(async run => {
      const { data, error } = await db
        .from(MESSAGES)
        .select('prospect_id, sent_at')
        .eq('direction', 'outbound')
        .not('sent_at', 'is', null)
        .in('prospect_id', run)
      if (error) throw error
      return data || []
    })
  )
  for (const message of runs.flat()) held.get(message.prospect_id)?.push(message.sent_at)
  return held
}

async function claimsFor(db, ids) {
  const held = new Map()
  const runs = await Promise.all(
    runsOf(ids, IDS_AT_ONCE).map(async run => {
      const { data, error } = await db
        .from(VISIT_EVENTS)
        .select('session_id')
        .eq('type', 'click')
        .eq('kind', CLAIM_KIND)
        .in('session_id', run)
      if (error) throw error
      return data || []
    })
  )
  for (const event of runs.flat()) held.set(event.session_id, (held.get(event.session_id) ?? 0) + 1)
  return held
}

/** Opens and visits are counted as `EngagedUtility.js` counts them, so mail scanners and link checkers do not count.
 * Dropped once dealt with after its latest reason; a new open after a call brings it back. */
async function engagedList(db, now) {
  const since = new Date(now.getTime() - OPEN_LOOKBACK_DAYS * 86_400_000).toISOString()
  const [opened, visited, replied] = await Promise.all([
    readAll(() =>
      db
        .from(MESSAGES)
        .select(OPEN_COLUMNS, { count: 'exact' })
        .eq('direction', 'outbound')
        .not('opened_at', 'is', null)
        .gte('last_open_at', since)
        .order('id')
    ),
    readAll(() =>
      db
        .from(VISITS)
        .select(VISIT_COLUMNS, { count: 'exact' })
        .not('prospect_id', 'is', null)
        .gte('last_seen_at', since)
        .order('id')
    ),
    db.from(PROSPECTS).select(DETAIL).eq('stage', 'replied').limit(500),
  ])
  if (replied.error) throw replied.error

  const mail = new Map()
  for (const message of opened.rows) {
    if (!mail.has(message.prospect_id)) mail.set(message.prospect_id, [])
    mail.get(message.prospect_id).push(message)
  }
  const visits = new Map()
  for (const visit of visited.rows) {
    if (!visits.has(visit.prospect_id)) visits.set(visit.prospect_id, [])
    visits.get(visit.prospect_id).push(visit)
  }
  const openers = [...mail.keys()].filter(id => engagementOf({ messages: mail.get(id) }))
  const wrote = new Map((replied.data || []).map(row => [row.id, row]))
  const read = [...new Set([...openers, ...visits.keys()])].filter(id => !wrote.has(id))
  const ids = [...new Set([...wrote.keys(), ...read])]
  if (!ids.length) return []

  const [rows, said, history, standing, sends, claims] = await Promise.all([
    rowsById(db, read),
    repliesFor(db, [...wrote.keys()]),
    callsFor(db, ids),
    standingsFor(db, ids),
    sendsFor(db, [...visits.keys()]),
    claimsFor(
      db,
      visited.rows.map(visit => visit.id)
    ),
  ])

  const engaged = []
  for (const row of [...wrote.values(), ...rows]) {
    if (!isRingable(row)) continue
    const reply = said.get(row.id) ?? null
    const site = siteActivity(
      (visits.get(row.id) ?? []).map(visit => ({ ...visit, claims: claims.get(visit.id) ?? 0 })),
      sends.get(row.id) ?? []
    )
    const found = engagementOf({
      messages: mail.get(row.id) ?? [],
      repliedAt: reply ? reply.at : null,
      reply: reply?.text ?? null,
      site,
    })
    if (!found) continue
    const calls = history.get(row.id) ?? []
    const last = calls[0] ?? null
    if (last && (outcomeEnds(last.outcome) || Date.parse(last.called_at) >= Date.parse(found.at))) {
      continue
    }
    const decided = standing.get(row.id)
    if (decided?.bought_at) continue
    if (decided?.dismissed_at && Date.parse(decided.dismissed_at) >= Date.parse(found.at)) continue
    engaged.push({ row, calls, engaged: found })
  }
  return engaged.sort((one, two) => byEngagement(one.engaged, two.engaged))
}

/** Rules run over the whole order at once, so a number listed twice is offered once, at its better spot. */
function ranking(pool, calls, index, taken, dueIds, { facts, companies, engagedBack, now }) {
  const history = new Map()
  for (const call of calls) {
    if (!history.has(call.prospect_id)) history.set(call.prospect_id, [])
    history.get(call.prospect_id).push(call)
  }
  for (const held of history.values()) {
    held.sort((one, two) => Date.parse(two.called_at) - Date.parse(one.called_at))
  }
  const medians = tradeMedians(pool.rows)

  const fresh = []
  const waiting = []
  for (const row of pool.rows) {
    if (dueIds.has(row.id) || !isCallable(row)) continue
    const held = {
      ...row,
      formed_on: formedOn(row, pool.formed),
      calls: history.get(row.id) ?? [],
      trade_median: medians.get(row.trade) ?? null,
      company: companies.get(row.id) ?? null,
      // Applied to the whole order, not only the drawn page, or the lift would never move anything.
      engaged_back: engagedBack?.get(row.id) ?? null,
    }
    if (!held.calls.length) {
      held.score = scoreOf(held, facts, now)
      fresh.push(held)
    } else if (atFrontDesk(held)) {
      waiting.push(held)
    }
  }
  fresh.sort(byScore)
  waiting.sort(byOwnerDue)

  const offered = kept([...fresh, ...waiting], index, taken)
  return {
    fresh: offered.filter(row => !row.calls.length),
    waiting: offered.filter(row => row.calls.length),
  }
}

export async function list(db, query, now = new Date()) {
  const asked = pageOf(query.page)
  const [answered, owed, pool, listed, calls, today, back] = await Promise.all([
    engagedList(db, now),
    dueList(db, now),
    callablePool(db),
    listingIndex(db),
    allCalls(db),
    callsToday(db, now),
    socialOrNone(() => engagedBackBy(db, now), 'what companies answered on Facebook'),
  ])
  const facts = factsOf({ metrics: pool.metrics, listings: listed.rows, calls })
  const engagedBack = back ?? new Map()
  const context = {
    facts,
    formed: pool.formed,
    companies: listed.companies,
    engagedBack,
    now,
  }

  const owedBy = new Map(owed.map(one => [one.row.id, one.owed]))
  const engaged = answered.map(one =>
    shaped(one.row, one.calls, {
      ...context,
      due: owedBy.get(one.row.id) ?? null,
      engaged: one.engaged,
    })
  )
  const first = new Set(engaged.map(row => row.id))
  const due = owed
    .filter(one => !first.has(one.row.id))
    .map(one => shaped(one.row, one.calls, { ...context, due: one.owed }))
  // A call back already holds this number; a second listing would ring the same phone.
  const taken = new Set([...engaged, ...due].map(row => phoneKey(row.phone)).filter(Boolean))
  const index = indexOf(listed.rows, calls)
  const placed = new Set([...first, ...due.map(row => row.id)])
  const ranked = ranking(pool, calls, index, taken, placed, context)

  const pages = Math.max(1, Math.ceil(ranked.fresh.length / PAGE_TAKE))
  const page = Math.min(asked, pages)
  const onPage = ranked.fresh.slice((page - 1) * PAGE_TAKE, page * PAGE_TAKE)
  const waiting = page === 1 ? ranked.waiting : []

  // Re-read before drawing: the set may be minutes old and someone may have opted out since.
  const [current, history] = await Promise.all([
    rowsById(
      db,
      [...onPage, ...waiting].map(row => row.id)
    ),
    callsFor(
      db,
      waiting.map(row => row.id)
    ),
  ])
  const byId = new Map(current.map(row => [row.id, row]))
  const draw = (rows, withCalls) =>
    rows.flatMap(row => {
      const read = byId.get(row.id)
      if (!read || !isCallable(read)) return []
      return [shaped(read, withCalls ? (history.get(row.id) ?? []) : [], context)]
    })

  const shown = {
    engaged: page === 1 ? engaged : [],
    due: page === 1 ? due : [],
    rows: draw(onPage, false),
    waiting: draw(waiting, true),
  }

  // Last and only for the drawn page: this read carries message text for about 4,000 companies otherwise.
  const drawn = [
    ...new Set(
      Object.values(shown)
        .flat()
        .map(row => row.id)
    ),
  ]
  const social = await socialOrNone(() => socialFor(db, drawn, now), 'the Facebook history')
  const withSocial = rows =>
    social ? rows.map(row => ({ ...row, social: social.get(row.id) ?? null })) : rows

  return {
    status: 200,
    body: {
      engaged: withSocial(shown.engaged),
      due: withSocial(shown.due),
      rows: withSocial(shown.rows),
      waiting: withSocial(shown.waiting),
      page,
      pages,
      today: { calls: today, goal: DAILY_CALL_GOAL },
    },
  }
}

/** Past times are refused, not clamped: a call back must be in the future. */
function callbackAt(value) {
  if (value === null || value === undefined || value === '') return { at: null }
  const when = new Date(value)
  if (Number.isNaN(when.getTime())) return { error: 'That call back time could not be read.' }
  const now = Date.now()
  if (when.getTime() <= now) return { error: 'A call back has to be set for a time still to come.' }
  if (when.getTime() > now + CALLBACK_MAX_DAYS * 86_400_000) {
    return { error: 'A call back can be set up to a year out.' }
  }
  return { at: when.toISOString() }
}

/**
 * Front Desk only. A blank name or number keeps what was known; the listing's main line is never the owner's.
 * A match with the owner finder confirms it (two independent sources); a different value replaces it unconfirmed.
 * With no `found` yet, only form errors are checked.
 */
function ownerAnswer(body, outcome, at, found = null) {
  const name = field(body.owner_name, OWNER_NAME_MAX)
  const typed = String(body.owner_phone ?? '').trim()
  if (!outcomeAsksOwner(outcome)) {
    if (name || typed) {
      return { error: 'Only a Front Desk call takes the owner’s name or number.' }
    }
    return { patch: null }
  }
  let ten = null
  if (typed) {
    ten = phoneKey(typed)
    if (!ten) return { error: 'That direct number is not a full phone number.' }
    if (ten === phoneKey(found?.phone)) ten = null
  }
  const patch = { owner_checked_at: at }
  if (name) {
    const held = String(found?.owner_name ?? '')
    if (!sameName(name, held)) {
      Object.assign(patch, { owner_name: name, owner_source: 'call', owner_name_confirmed: false })
    } else if (found?.owner_source !== 'call') {
      patch.owner_name_confirmed = true
    }
  }
  if (ten) {
    if (ten !== phoneKey(found?.owner_phone)) {
      Object.assign(patch, {
        owner_phone: spokenNumber(ten),
        owner_phone_source: 'call',
        owner_phone_confirmed: false,
      })
    } else if (phoneSourceOf(found) !== 'call') {
      patch.owner_phone_confirmed = true
    }
  }
  return { patch }
}

function sameName(one, two) {
  const plain = value =>
    String(value ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  return Boolean(plain(one)) && plain(one) === plain(two)
}

export async function record(db, body, account) {
  const prospectId = uuid(body.id)
  if (!prospectId) return { status: 400, body: { error: 'Pick the business the call was to.' } }

  const outcome = String(body.outcome ?? '')
  if (!OFFERED_OUTCOMES.includes(outcome)) {
    return { status: 400, body: { error: 'Pick what the call came to.' } }
  }

  const callback = callbackAt(body.callback_at)
  if (callback.error) return { status: 400, body: { error: callback.error } }
  // Only Call Back, Front Desk and Pipeline carry a time.
  if (callback.at && !outcomeTakesCallback(outcome)) {
    return {
      status: 400,
      body: { error: 'Only a Call Back, a Front Desk call or Pipeline takes a time.' },
    }
  }
  // Checked again below against the business's own number once it is read.
  const asked = ownerAnswer(body, outcome, null)
  if (asked.error) return { status: 400, body: { error: asked.error } }
  // No time given: call back defaults to a day out, pipeline follow-up to a week.
  const ringBack =
    outcomeTakesCallback(outcome) && !callback.at
      ? defaultCallbackAt(new Date(), outcome).toISOString()
      : callback.at

  // The business must pass the list's floor (`isRingable`), or a copied id could log a call against an opt-out.
  const found = await db
    .from(PROSPECTS)
    .select(
      'id, name, phone, email, trade, town, website, site_kind, stage, source, business_status, call_due_at, owner_name, owner_phone, owner_source, owner_name_confirmed, owner_phone_confirmed, owner_phone_source'
    )
    .eq('id', prospectId)
    .maybeSingle()
  if (found.error) return refusal(found.error, NOT_RECORDED)
  if (!found.data) return { status: 404, body: { error: 'That business is no longer on file.' } }
  if (!isCallable(found.data) && !isRingable(found.data)) {
    return { status: 409, body: { error: 'That business is not on the call list.' } }
  }

  // Owner before call: a call saved without the front desk's number would ring the front desk again.
  const owner = ownerAnswer(body, outcome, new Date().toISOString(), found.data)
  if (owner.patch) {
    const { error } = await db.from(PROSPECTS).update(owner.patch).eq('id', prospectId)
    if (error) return refusal(error, NOT_RECORDED)
  }

  const interested = interestIn(outcome)
  const written = await db
    .from(CALLS)
    .insert({
      prospect_id: prospectId,
      outcome,
      note: field(body.note, NOTE_MAX),
      interested,
      callback_at: ringBack,
      called_by: account.userId,
    })
    .select('id, called_at')
    .maybeSingle()
  if (written.error) return refusal(written.error, NOT_RECORDED)

  const filed = await carry(db, found.data, body, ringBack, interested)

  // Re-counted, not incremented, so calls from other screens are included.
  let today = null
  try {
    today = { calls: await callsToday(db), goal: DAILY_CALL_GOAL }
  } catch (cause) {
    console.error('calls-admin: the day was not counted: %s', cause?.message || cause)
  }

  return {
    status: 200,
    body: {
      ok: true,
      call: written.data?.id ?? null,
      called_at: written.data?.called_at ?? null,
      callback_at: ringBack,
      pipeline: outcomeFilesPipeline(outcome) ? filed : null,
      owner: owner.patch ? ownerAfter(found.data, owner.patch) : null,
      today,
    },
  }
}

function ownerAfter(business, patch) {
  const now = ownerFields({ ...business, ...patch })
  return {
    name: now.owner_name,
    name_confirmed: now.owner_name_confirmed,
    phone: now.owner_phone,
    phone_confirmed: now.owner_phone_confirmed,
    from: now.owner_from,
    phone_from: now.owner_phone_from,
  }
}

/**
 * Only a call that reached a buyer makes a lead. Pipeline also stamps `pipeline_at` (read by the Pi routine)
 * and un-rules-out the lead. Errors are swallowed because the call is already saved.
 * @returns {Promise<boolean>} whether the lead was kept and stamped
 */
async function carry(db, prospect, body, callbackAt, interested) {
  const outcome = String(body.outcome ?? '')
  if (!callMakesLead(outcome, interested)) return false
  const pipeline = outcomeFilesPipeline(outcome)

  try {
    const lead = await keepLead(
      {
        source: SOURCES.call,
        ref: prospect.id,
        email: prospect.email,
        phone: prospect.phone,
        business: prospect.name,
        trade: prospect.trade,
        website: prospect.website,
        town: prospect.town,
        note: field(body.note, NOTE_MAX),
      },
      db
    )
    if (!lead) return false

    const at = new Date().toISOString()
    const { error } = await db
      .from(SPINE)
      .update({
        contacted_at: at,
        ...(callbackAt ? { due_at: callbackAt } : {}),
        ...(pipeline ? { pipeline_at: at, dismissed_at: null, dismissed_reason: null } : {}),
        updated_at: at,
      })
      .eq('id', lead.id)
    if (error) {
      console.error('calls-admin: the lead was not stamped: %s', error.message)
      return false
    }
    return true
  } catch (cause) {
    console.error('calls-admin: the lead was not kept: %s', cause?.message || cause)
    return false
  }
}

/** On demand only: each photo is a billed Google request. `listed` tells no-listing from no-photos. */
async function photos(db, value) {
  const id = uuid(value)
  if (!id) return { status: 400, body: { error: 'That is not a business on the list.' } }
  const { data, error } = await db
    .from(PROSPECTS)
    .select('place_id, place_photos')
    .eq('id', id)
    .maybeSingle()
  if (error) return refusal(error, PHOTOS_UNREAD)
  if (!data) return { status: 404, body: { error: 'That business is not on the list.' } }
  if (!data.place_id) return { status: 200, body: { photos: [], listed: false } }
  if (!PLACES_KEY) return { status: 503, body: { error: 'Google photos are not set up here.' } }

  const held = keptPhotos(data.place_photos)
  let listed = held.fresh ? held.photos : null
  if (!listed) {
    try {
      listed = await listingPhotos(data.place_id, { key: PLACES_KEY })
      await keepPhotos(db, id, listed)
    } catch (cause) {
      if (!held.photos) {
        console.error('calls-admin photos: %s', cause.message)
        return { status: 502, body: { error: PHOTOS_UNREAD } }
      }
      console.error('calls-admin photos: %s, showing what is on file', cause.message)
      listed = held.photos
    }
  }
  const found = await photoAddresses(listed, { key: PLACES_KEY })
  return { status: 200, body: { photos: found, listed: true } }
}

function keptPhotos(held) {
  const photos = Array.isArray(held?.photos) ? held.photos : null
  if (!photos) return { photos: null, fresh: false }
  const at = Date.parse(held?.at ?? '')
  const fresh = Number.isFinite(at) && Date.now() - at < PHOTOS_KEPT_MS
  return { photos, fresh }
}

async function keepPhotos(db, id, photos) {
  const { error } = await db
    .from(PROSPECTS)
    .update({ place_photos: { at: new Date().toISOString(), photos } })
    .eq('id', id)
  if (error) console.error('calls-admin photos: not kept: %s', error.message)
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return

  const authorization = request.headers.authorization || ''
  if (!authorization.startsWith('Bearer ')) {
    return response.status(401).json({ error: 'not authorized' })
  }
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    return response.status(405).json({ error: 'GET or POST only' })
  }

  const wired = connect()
  if (!wired) return response.status(503).json({ error: 'The database is not configured here.' })

  response.setHeader('Cache-Control', 'private, no-store')

  try {
    const account = await authorizeAdmin(wired, authorization)
    if (account.status) return response.status(account.status).json({ error: account.error })

    const query = request.query ?? {}
    let answer
    try {
      answer =
        request.method === 'POST'
          ? await record(wired.db, request.body ?? {}, account)
          : query.photos
            ? await photos(wired.db, query.photos)
            : await list(wired.db, query)
    } catch (cause) {
      answer = refusal(
        cause,
        request.method === 'POST' ? NOT_RECORDED : query.photos ? PHOTOS_UNREAD : LIST_UNREAD
      )
    }
    return response.status(answer.status).json(answer.body)
  } catch (cause) {
    console.error('calls-admin: %s', cause.message)
    return response.status(502).json({ error: 'The call list endpoint did not answer.' })
  }
}
