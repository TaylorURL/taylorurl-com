/**
 * Runs the notifications endpoint handler end to end, with a fake PostgREST database and a recording provider.
 * Any request to another host fails the run, so nothing here really sends.
 *
 * npm run check:notify-door
 */
import { expect as check, finish } from '../../../../scripts/harness/checks.js'
import {
  SETUP,
  answerTo,
  digestOf,
  sameIgnoringCase,
} from '../../../../scripts/mail/notify-fixture.js'

// Read once at load, so they must be set before the endpoint is imported. Neither key opens anything.
const SUPABASE_URL = 'http://notify.test'
process.env.SUPABASE_URL = SUPABASE_URL
process.env.SUPABASE_SERVICE_ROLE_KEY = 'a-service-key-for-the-cases'
process.env.SUPABASE_ANON_KEY = 'an-anon-key-for-the-cases'
process.env.RESEND_API_KEY = 'a-resend-key-for-the-cases'
process.env.CRON_SECRET = 'a-cron-secret-for-the-cases'

const { CAPS } = await import('../NotifyService.js')

const REST = `${SUPABASE_URL}/rest/v1/`
const RESEND_ENDPOINT = 'https://api.resend.com/emails'

/** The studio's own mailbox. No other address appears in this file. */
const SEAT = 'trenton@taylorurl.com'
const SECOND_SEAT = 'trenton+second@taylorurl.com'
const OTHER_TENANT_SEAT = 'trenton+other@taylorurl.com'

/** One `column.operator.value` clause. An unknown operator is a fault, since an ignored filter could leak another project's rows. */
function matches(row, column, expression) {
  if (expression.startsWith('not.')) return !matches(row, column, expression.slice(4))
  const at = expression.indexOf('.')
  const operator = at === -1 ? expression : expression.slice(0, at)
  const value = at === -1 ? '' : expression.slice(at + 1)

  if (operator === 'eq') return sameIgnoringCase(String(row[column] ?? ''), value)
  if (operator === 'is') return value === 'null' ? row[column] == null : Boolean(row[column])
  if (operator === 'in') {
    return value
      .replace(/^\(|\)$/g, '')
      .split(',')
      .some(one => sameIgnoringCase(String(row[column] ?? ''), one.replace(/^"|"$/g, '')))
  }
  if (operator === 'gte') return String(row[column] ?? '') >= value
  if (operator === 'lt') return String(row[column] ?? '') < value
  throw new Error(`the endpoint used an operator these cases do not know: ${operator}`)
}

/** An `or=(clause,clause)` group, which is how a claim is taken back. */
function matchesAny(row, group) {
  return group
    .replace(/^\(|\)$/g, '')
    .split(',')
    .some(clause => {
      const at = clause.indexOf('.')
      return matches(row, clause.slice(0, at), clause.slice(at + 1))
    })
}

function selects(row, parameters) {
  for (const [key, value] of parameters) {
    if (['select', 'order', 'limit', 'offset', 'columns'].includes(key)) continue
    if (key === 'or') {
      if (!matchesAny(row, value)) return false
      continue
    }
    if (!matches(row, key, value)) return false
  }
  return true
}

/** The tables one case runs against, read back afterwards to check what was really written. */
function world({ projects = [], recipients = [], deliveries = [], suppression = [] } = {}) {
  return {
    tables: {
      notify_projects: projects,
      notify_recipients: recipients,
      notify_deliveries: deliveries,
      suppression,
    },
    // The ledger's unique pair. Accepting a second claim here would let a double send pass every case.
    unique: { notify_deliveries: ['project_id', 'idempotency_key'] },
    asked: [],
    missing: [],
  }
}

let live = world()

/** Everything asked of a host neither stand-in answers for. */
const stray = []

/** The messages the provider was handed, in order. */
let handed = []

/** Which handovers the provider refuses, by the address they are aimed at. */
let refuses = new Set()

function answer(status, payload, headers = {}) {
  return new Response(payload === null ? null : JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

/** How PostgREST states a total, which is where a count is read from. */
const range = total => (total ? `0-${total - 1}/${total}` : `*/0`)

function database(url, request) {
  const table = url.pathname.slice('/rest/v1/'.length).split('/')[0]
  live.asked.push(`${request.method} ${table}`)

  if (live.missing.includes(table)) {
    return answer(404, {
      code: 'PGRST205',
      message: `Could not find the table 'public.${table}' in the schema cache`,
    })
  }

  const rows = live.tables[table] || (live.tables[table] = [])
  const parameters = [...url.searchParams.entries()]
  const wanted = () => rows.filter(row => selects(row, parameters))
  const returning = url.searchParams.has('select')

  if (request.method === 'POST') {
    const posted = JSON.parse(request.body)
    const unique = live.unique[table]
    if (
      unique &&
      rows.some(row => unique.every(column => sameIgnoringCase(row[column], posted[column])))
    ) {
      return answer(409, {
        code: '23505',
        message: `duplicate key value violates unique constraint "${table}_key"`,
        details: null,
        hint: null,
      })
    }
    const now = new Date().toISOString()
    const held = {
      id: `${table}-${rows.length + 1}`,
      sent_at: null,
      failed_at: null,
      error: null,
      delivered: 0,
      provider_ids: [],
      claimed_at: now,
      created_at: now,
      ...posted,
    }
    rows.push(held)
    return answer(201, returning ? [held] : null)
  }

  if (request.method === 'PATCH') {
    const patch = JSON.parse(request.body)
    const hit = wanted()
    for (const row of hit) Object.assign(row, patch)
    return answer(200, returning ? hit : null)
  }

  const hit = wanted()
  const counting = String(request.headers.prefer || '').includes('count=exact')
  const headers = counting ? { 'Content-Range': range(hit.length) } : {}
  if (request.method === 'HEAD') return new Response(null, { status: 200, headers })
  return answer(200, hit, headers)
}

/** Fake Resend that records messages. Addresses in `refuses` are refused the way the provider refuses them. */
function provider(request) {
  const body = JSON.parse(request.body)
  handed.push({ body, headers: request.headers })
  if (body.to.some(address => refuses.has(String(address).toLowerCase()))) {
    return new Response('the provider refused it', { status: 422 })
  }
  return answer(200, { id: `provider-${handed.length}` })
}

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const headers = {}
  const raw = init.headers ?? (typeof input === 'object' ? input.headers : null)
  if (raw && typeof raw.forEach === 'function') raw.forEach((value, key) => (headers[key] = value))
  else Object.assign(headers, raw || {})
  const request = { method: init.method || 'GET', headers, body: init.body }

  if (url.href.startsWith(REST)) return database(url, request)
  if (url.href === RESEND_ENDPOINT) return provider(request)

  stray.push(url.href)
  throw new Error(`nothing should be asking ${url.href}`)
}

const SECRETS = {
  desk: 'a-desk-secret-for-the-cases',
  shop: 'a-shop-secret-for-the-cases',
  burst: 'a-burst-secret-for-the-cases',
  capped: 'a-capped-secret-for-the-cases',
  paused: 'a-paused-secret-for-the-cases',
}

/** A project row. Each case needs its own slug: the burst window per slug lasts for the whole process. */
function project(slug, extra = {}) {
  return {
    id: `project-${slug}`,
    slug,
    name: `Example ${slug[0].toUpperCase()}${slug.slice(1)}`,
    secret_sha256: digestOf(SECRETS[slug]),
    from_name: `Example ${slug[0].toUpperCase()}${slug.slice(1)}`,
    from_address: 'notifications@taylorurl.com',
    reply_to: null,
    accent: '#4b45d4',
    mark_url: '/site-icons/example.com.png',
    mark_ground: 'light',
    site_url: 'https://www.example.com',
    link_label: 'Open The Desk',
    footer_line: 'Example Desk',
    burst_limit: 500,
    daily_limit: 500,
    active: true,
    created_at: '2026-01-01T00:00:00.000Z',
    ...extra,
  }
}

function seat(slug, email, extra = {}) {
  return {
    id: `seat-${slug}-${email}`,
    project_id: `project-${slug}`,
    email,
    name: null,
    min_severity: 'info',
    active: true,
    created_at: '2026-01-01T00:00:00.000Z',
    ...extra,
  }
}

const handler = (await import('../../../../api/notify.js')).default

/** One request, answered. The body comes parsed with its length stated, as the platform sends it. */
async function call({ method = 'POST', secret, slug, body, headers = {}, address = '1.1.1.1' }) {
  const sent = {
    ...(secret === undefined ? {} : { authorization: `Bearer ${secret}` }),
    ...(slug === undefined ? {} : { 'x-notify-project': slug }),
    ...(body === undefined ? {} : { 'content-length': String(Buffer.byteLength(body)) }),
    'x-forwarded-for': address,
    ...headers,
  }

  return answerTo(handler, { method, headers: sent, body: body === undefined ? '' : body })
}

/** One posted notification, as a caller would put it on the wire. */
const post = (secret, slug, notification, extra = {}) =>
  call({ secret, slug, body: JSON.stringify(notification), ...extra })

/** Points the stand-in at a fresh world and forgets what the provider held. */
function open(built) {
  live = built
  handed = []
  refuses = new Set()
  return live
}

{
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT), seat('desk', SECOND_SEAT)],
    })
  )

  const answered = await post(SECRETS.desk, 'desk', SETUP)
  check(answered.status === 200, 'an ordinary notification did not answer 200')
  check(answered.body.delivered === 2, 'both seats were not reached')
  check(answered.body.recipients === 2, 'the seats were miscounted')
  check(answered.body.failed === 0, 'a delivery that worked reported a failure')
  check(answered.body.duplicate === false, 'a first send was reported as a duplicate')
  check(answered.body.project === 'desk', 'the answer did not name the project')
  check(answered.body.severity === 'urgent', 'the answer did not carry the severity back')
  check(
    answered.headers['cache-control'] === 'private, no-store',
    "an answer carrying a project's own record was left cacheable"
  )

  check(handed.length === 2, 'the provider was handed the wrong number of messages')
  check(
    handed.every(one => one.body.to.length === 1),
    'seats were handed over in one shared to and can see each other'
  )
  check(
    handed
      .map(one => one.body.to[0])
      .sort()
      .join() === [SEAT, SECOND_SEAT].sort().join(),
    'the message did not reach the seats on the project'
  )
  check(
    handed.every(one => one.body.from === 'Example Desk <notifications@taylorurl.com>'),
    'the message did not leave as the project'
  )
  check(
    handed.every(
      one => one.body.html.includes('#4b45d4') && one.body.html.includes('Example Desk')
    ),
    "the message did not carry the project's own identity"
  )

  const [ledger] = state.tables.notify_deliveries
  check(ledger && ledger.sent_at, 'a sent notification was not stamped sent')
  check(ledger && ledger.delivered === 2, 'the ledger did not record who was reached')
  check(ledger && ledger.provider_ids.length === 2, "the provider's own ids were discarded")
  check(ledger && ledger.error === null, 'a clean delivery recorded a fault')
  check(answered.body.id === ledger.id, 'the answer named an id the ledger does not hold')
}

{
  const state = open(
    world({
      projects: [project('desk'), project('shop')],
      recipients: [seat('desk', SEAT), seat('shop', OTHER_TENANT_SEAT)],
    })
  )

  const none = await call({ method: 'POST', slug: 'desk', body: JSON.stringify(SETUP) })
  check(none.status === 401, 'a call carrying no credential was not refused')

  const wrong = await post('nothing-like-a-secret', 'desk', SETUP)
  check(wrong.status === 401, 'an unrecognised secret was not refused')

  const unnamed = await post(SECRETS.desk, undefined, SETUP)
  check(unnamed.status === 401, 'a call naming no project was allowed')

  const other = await post(SECRETS.desk, 'shop', SETUP)
  check(other.status === 401, "a project's own secret was allowed to name another project")

  const said = new Set([none.body.error, wrong.body.error, unnamed.body.error, other.body.error])
  check(said.size === 1, 'the refusals are worded differently and say which projects exist')

  check(handed.length === 0, 'a refused call still sent a message')
  check(state.tables.notify_deliveries.length === 0, 'a refused call wrote a ledger row')
  check(
    !state.asked.some(one => one.endsWith('notify_recipients')),
    "a refused call read somebody's recipients"
  )
  check(
    !state.asked.length || state.asked.every(one => one.endsWith('notify_projects')),
    'a refused call reached past the credential check'
  )
}

{
  // Posting as a second tenant via the scheduler catches a send that reads every project's recipients.
  const state = open(
    world({
      projects: [project('desk'), project('shop')],
      recipients: [seat('desk', SEAT), seat('shop', OTHER_TENANT_SEAT)],
    })
  )

  const answered = await post(process.env.CRON_SECRET, 'shop', SETUP)
  check(answered.status === 200, 'the studio could not post for a project')
  check(answered.body.project === 'shop', 'the studio posted as the wrong project')
  check(handed.length === 1, "a project's notification reached more seats than it has")
  check(
    handed[0].body.to[0] === OTHER_TENANT_SEAT,
    "one project's notification reached another project's seat"
  )
  check(
    state.tables.notify_deliveries[0].project_id === 'project-shop',
    'the delivery was recorded against the wrong project'
  )
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))

  const first = await post(SECRETS.desk, 'desk', SETUP)
  const again = await post(SECRETS.desk, 'desk', SETUP)

  check(first.body.delivered === 1, 'the first post of a key reached nobody')
  check(again.status === 200, 'a retry of a sent key did not answer 200')
  check(again.body.duplicate === true, 'a retry of a sent key was not reported as a duplicate')
  check(again.body.delivered === 0, 'a retry of a sent key sent something')
  check(
    again.body.id === first.body.id,
    'a retry was answered with a different id, so the two read as two notifications'
  )
  check(handed.length === 1, 'a retry of a sent key was handed to the provider a second time')
  check(state.tables.notify_deliveries.length === 1, 'a retry of a sent key wrote a second row')

  // Proves the refusal above was the key, not the project being silenced.
  const next = await post(SECRETS.desk, 'desk', { ...SETUP, idempotency_key: 'signal:second' })
  check(next.body.delivered === 1, 'a second notification under its own key reached nobody')
  check(handed.length === 2, 'a second notification was not handed over')
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))

  const stated = await call({
    secret: SECRETS.desk,
    slug: 'desk',
    body: JSON.stringify(SETUP),
    headers: { 'content-length': String(CAPS.request + 1) },
  })
  check(stated.status === 413, 'a body stating a length past the ceiling was not refused')

  // No stated length: a ceiling read only from the header would let this through.
  const measured = await call({
    secret: SECRETS.desk,
    slug: 'desk',
    body: JSON.stringify({ ...SETUP, body: 'x'.repeat(CAPS.request) }),
    headers: { 'content-length': undefined },
  })
  check(measured.status === 413, 'a body past the ceiling stating no length was not refused')

  check(state.asked.length === 0, 'a body past the ceiling was read against the database')
  check(handed.length === 0, 'a body past the ceiling still sent a message')
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))

  const refused = {
    'no subject': { ...SETUP, subject: '   ' },
    'neither lines nor body': { subject: 'A setup' },
    'an unknown severity': { ...SETUP, severity: 'loud' },
    'a link that is not https': { ...SETUP, link: { url: 'http://www.example.com' } },
    'a malformed idempotency key': { ...SETUP, idempotency_key: 'not a key' },
  }
  for (const [what, body] of Object.entries(refused)) {
    const answered = await post(SECRETS.desk, 'desk', body)
    check(answered.status === 400, `${what} was accepted`)
    check(Boolean(answered.body.error), `${what} was refused without saying why`)
  }

  const notJson = await call({ secret: SECRETS.desk, slug: 'desk', body: 'not json at all' })
  check(notJson.status === 400, 'a body that is not JSON was not refused')

  check(handed.length === 0, 'a malformed notification still sent a message')
  check(state.tables.notify_deliveries.length === 0, 'a malformed notification wrote a ledger row')
}

{
  const state = open(
    world({ projects: [project('burst', { burst_limit: 3 })], recipients: [seat('burst', SEAT)] })
  )

  for (let at = 0; at < 3; at += 1) {
    const allowed = await post(SECRETS.burst, 'burst', { ...SETUP, idempotency_key: `burst:${at}` })
    check(allowed.status === 200, `a notification inside the burst was refused at ${at}`)
  }
  const refused = await post(SECRETS.burst, 'burst', { ...SETUP, idempotency_key: 'burst:over' })
  check(refused.status === 429, 'the burst ceiling did not hold')
  check(refused.headers['retry-after'] === '600', 'the burst ceiling did not say how long to wait')
  check(handed.length === 3, 'a notification past the burst ceiling was still sent')
  check(state.tables.notify_deliveries.length === 3, 'a refused notification wrote a ledger row')
}

{
  // The daily ceiling is counted in the table, so it holds across instances.
  const day = new Date().toISOString()
  const state = open(
    world({
      projects: [project('capped', { daily_limit: 2 })],
      recipients: [seat('capped', SEAT)],
      deliveries: [0, 1].map(at => ({
        id: `already-${at}`,
        project_id: 'project-capped',
        idempotency_key: `already:${at}`,
        severity: 'info',
        subject: 'Already sent',
        sent_at: day,
        created_at: day,
        claimed_at: day,
      })),
    })
  )

  const refused = await post(SECRETS.capped, 'capped', SETUP)
  check(refused.status === 429, 'the daily ceiling did not hold')
  check(
    refused.headers['retry-after'] === '86400',
    'the daily ceiling did not say how long to wait'
  )
  check(handed.length === 0, 'a notification past the daily ceiling was still sent')
  check(state.tables.notify_deliveries.length === 2, 'a refused notification wrote a ledger row')
}

{
  // The window must refuse before the database is asked, or a keyless caller drives one lookup for every request.
  const state = open(world({ projects: [project('desk')] }))
  const flood = '203.0.113.7'

  let refused = null
  for (let at = 0; at < 700 && !refused; at += 1) {
    const answered = await call({ method: 'POST', body: '{}', address: flood })
    if (answered.status === 429) refused = answered
    else if (answered.status !== 401) {
      check(false, `an anonymous call answered ${answered.status} rather than 401`)
      break
    }
  }
  check(Boolean(refused), 'an address with no credential was never throttled')
  check(
    refused && refused.headers['retry-after'] === '600',
    'the door did not say how long to wait'
  )
  check(state.asked.length === 0, 'an anonymous flood was read against the database')
}

{
  // The caller controls `X-Forwarded-For`, so the window must key on the platform's own header instead.
  const state = open(world({ projects: [project('desk')] }))

  let refused = null
  for (let at = 0; at < 700 && !refused; at += 1) {
    const answered = await call({
      method: 'POST',
      body: '{}',
      address: `198.51.100.${at % 256}`,
      headers: { 'x-vercel-forwarded-for': '203.0.113.9' },
    })
    if (answered.status === 429) refused = answered
    else if (answered.status !== 401) {
      check(false, `a rotating anonymous call answered ${answered.status} rather than 401`)
      break
    }
  }
  check(Boolean(refused), 'rotating a forwarded-for header bought an unmetered allowance')
  check(state.asked.length === 0, 'a rotating anonymous flood was read against the database')
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))
  refuses = new Set([SEAT])

  const failed = await post(SECRETS.desk, 'desk', SETUP)
  check(failed.status === 502, 'a run that reached nobody did not answer 502')
  check(Boolean(failed.body.error), 'a failed run said nothing about it')
  check(failed.body.delivered === undefined, 'a failed run reported a delivery')

  const [ledger] = state.tables.notify_deliveries
  check(ledger.failed_at && !ledger.sent_at, 'a failed run did not mark its claim failed')
  check(Boolean(ledger.error), 'a failed run kept no reason')

  // The claim keeps the failure instead of being deleted, so the same key can be retried.
  refuses = new Set()
  const retried = await post(SECRETS.desk, 'desk', SETUP)
  check(retried.status === 200, 'the same key could not be retried after a failure')
  check(retried.body.delivered === 1, 'a retried notification reached nobody')
  check(state.tables.notify_deliveries.length === 1, 'a retry wrote a second ledger row')
  check(state.tables.notify_deliveries[0].sent_at, 'a retaken claim was not stamped sent')
}

{
  // Every new project starts with no seats. Reaching nobody must be a failure, or a retry reads `duplicate`, which means delivered.
  const state = open(world({ projects: [project('desk')], recipients: [] }))

  const first = await post(SECRETS.desk, 'desk', SETUP)
  check(first.status === 200, 'a post with nobody to reach did not answer 200')
  check(first.body.delivered === 0, 'a post with nobody to reach claimed a delivery')
  check(Boolean(first.body.reason), 'a post with nobody to reach did not say so')
  check(handed.length === 0, 'a post with nobody to reach still handed something over')

  const [ledger] = state.tables.notify_deliveries
  check(!ledger.sent_at, 'a post reaching nobody was stamped sent')
  check(Boolean(ledger.failed_at && ledger.error), 'a post reaching nobody kept no failure')

  const again = await post(SECRETS.desk, 'desk', SETUP)
  check(again.body.duplicate !== true, 'a second post reaching nobody was answered as delivered')
  check(again.body.delivered === 0, 'a second post reaching nobody claimed a delivery')
  check(Boolean(again.body.reason), 'a second post reaching nobody stopped saying so')
  check(handed.length === 0, 'a second post reaching nobody handed something over')

  state.tables.notify_recipients.push(seat('desk', SEAT))
  const seeded = await post(SECRETS.desk, 'desk', SETUP)
  check(seeded.body.delivered === 1, 'seeding a seat did not let the held key go out')
  check(handed.length === 1, 'seeding a seat did not reach the provider')
  check(
    state.tables.notify_deliveries.length === 1,
    'three posts of one key wrote more than one row'
  )
  check(
    state.tables.notify_deliveries[0].sent_at,
    'the post that reached somebody was not stamped sent'
  )
}

{
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT), seat('desk', SECOND_SEAT)],
    })
  )
  refuses = new Set([SECOND_SEAT])

  const partial = await post(SECRETS.desk, 'desk', SETUP)
  check(partial.status === 200, 'a partial delivery did not answer 200')
  check(partial.body.delivered === 1, 'a partial delivery did not report who was reached')
  check(partial.body.failed === 1, 'a partial delivery did not report the address that was not')
  check(partial.body.recipients === 2, 'a partial delivery miscounted the seats')

  const [ledger] = state.tables.notify_deliveries
  check(ledger.sent_at && !ledger.failed_at, 'a partial delivery was recorded as a failure')
  check(Boolean(ledger.error), 'a partial delivery kept no reason for the half that failed')
}

{
  // A run that died mid-send leaves a claim like one in flight; without a time limit every retry reads `duplicate`.
  const abandoned = new Date(Date.now() - 10 * 60 * 1000).toISOString()
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT)],
      deliveries: [
        {
          id: 'orphan',
          project_id: 'project-desk',
          idempotency_key: SETUP.idempotency_key,
          severity: 'urgent',
          subject: SETUP.subject,
          recipients: 1,
          delivered: 0,
          provider_ids: [],
          sent_at: null,
          failed_at: null,
          error: null,
          claimed_at: abandoned,
          created_at: abandoned,
        },
      ],
    })
  )

  const retaken = await post(SECRETS.desk, 'desk', SETUP)
  check(retaken.status === 200, 'a claim nobody finished could not be taken back')
  check(retaken.body.duplicate === false, 'a claim nobody finished was answered as a duplicate')
  check(retaken.body.delivered === 1, 'a claim nobody finished reached nobody on the retry')
  check(state.tables.notify_deliveries.length === 1, 'taking a claim back wrote a second row')
  check(state.tables.notify_deliveries[0].sent_at, 'a retaken claim was not stamped sent')
}

{
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT)],
      deliveries: [
        {
          id: 'in-flight',
          project_id: 'project-desk',
          idempotency_key: SETUP.idempotency_key,
          severity: 'urgent',
          subject: SETUP.subject,
          recipients: 1,
          sent_at: null,
          failed_at: null,
          claimed_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        },
      ],
    })
  )

  const held = await post(SECRETS.desk, 'desk', SETUP)
  check(held.body.duplicate === true, 'a send in flight was taken off the run holding it')
  check(handed.length === 0, 'a send in flight was sent a second time alongside it')
  check(state.tables.notify_deliveries.length === 1, 'a send in flight wrote a second row')
}

{
  const state = open(
    world({ projects: [project('paused', { active: false })], recipients: [seat('paused', SEAT)] })
  )

  const refused = await post(SECRETS.paused, 'paused', SETUP)
  check(refused.status === 403, 'a project that is not sending was allowed to send')
  check(handed.length === 0, 'a project that is not sending still sent a message')
  check(state.tables.notify_deliveries.length === 0, 'a refused project wrote a ledger row')

  const record = await call({ method: 'GET', secret: SECRETS.paused, slug: 'paused' })
  check(record.status === 200, 'a paused project could not read its own record')
  check(record.body.active === false, 'a paused project was told it was sending')
}

{
  const day = new Date().toISOString()
  open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT), seat('desk', SECOND_SEAT, { active: false })],
      deliveries: [
        {
          id: 'earlier',
          project_id: 'project-desk',
          idempotency_key: 'earlier',
          severity: 'info',
          subject: 'Earlier',
          sent_at: day,
          created_at: day,
          claimed_at: day,
        },
      ],
    })
  )

  const record = await call({ method: 'GET', secret: SECRETS.desk, slug: 'desk' })
  check(record.status === 200, 'a project could not read its own record')
  check(record.body.project === 'desk', 'the record did not name the project')
  check(record.body.active === true, 'the record did not say whether the project is sending')
  check(record.body.recipients === 1, 'the record counted a paused seat as a seat')
  check(record.body.sent_24h === 1, "the record did not say what the day's ceiling has counted")
  check(
    record.body.from === 'Example Desk <notifications@taylorurl.com>',
    'the record hid the sender'
  )
  check(handed.length === 0, 'proving a credential sent a message')

  // Counts only: the credential belongs to a machine and must not read contact details.
  const said = JSON.stringify(record.body)
  check(!said.includes('@taylorurl.com"'), 'a record handed out an address')
  check(!said.includes(SEAT), "a record handed out a client's own seat")
  check(!said.includes(digestOf(SECRETS.desk)), 'a record handed back the credential digest')

  const other = await call({ method: 'GET', secret: SECRETS.desk, slug: 'shop' })
  check(other.status === 401, "a project read another project's record")
}

{
  open(world({ projects: [project('desk')] }))

  const wrongMethod = await call({ method: 'DELETE', secret: SECRETS.desk, slug: 'desk' })
  check(wrongMethod.status === 405, 'a method the endpoint does not take was not refused')
  check(wrongMethod.headers.allow === 'GET, POST', 'a 405 did not name the methods it takes')
  check(
    wrongMethod.headers['cache-control'] === 'private, no-store',
    'a refusal was left cacheable'
  )
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))
  state.missing = ['notify_projects', 'notify_recipients', 'notify_deliveries']

  const answered = await post(SECRETS.desk, 'desk', SETUP)
  check(answered.status === 503, 'a deployment ahead of its migration did not say so')
  check(handed.length === 0, 'a deployment with no tables still sent a message')
}

check(stray.length === 0, `something was asked of ${stray.join(', ')}`)

await finish()

console.log(
  'notify-door: the endpoint answers a good post by reaching every seat on the project one ' +
    'handover at a time, refuses a missing, unknown or borrowed credential in one sentence ' +
    'without reading a recipient, sends a repeated key once, refuses a body past the ceiling ' +
    'before it reads one, holds the burst, the day and the door itself and says how long each ' +
    'waits, reports a transport failure as a failure and leaves the key retryable, reports a ' +
    'partial delivery as partial, keeps a post that reached nobody retakeable so seeding the ' +
    'seat sends it, takes back a claim nobody was left to finish while leaving one in flight ' +
    'alone, and answers a credential check with counts rather than addresses'
)
