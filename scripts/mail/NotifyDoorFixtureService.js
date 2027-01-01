// The world the notifications endpoint runs in for its door checks: a fake database and provider, the
// tenants, and the calls a project makes. Any request to another host is recorded in `stray` and fails.
import { answerTo, digestOf, sameIgnoringCase } from './NotifyFixtureUtility.js'

// Read once at load, so they must be set before the endpoint is imported. Neither key opens anything.
const SUPABASE_URL = 'http://notify.test'
process.env.SUPABASE_URL = SUPABASE_URL
process.env.SUPABASE_SERVICE_ROLE_KEY = 'a-service-key-for-the-cases'
process.env.SUPABASE_ANON_KEY = 'an-anon-key-for-the-cases'
process.env.RESEND_API_KEY = 'a-resend-key-for-the-cases'
process.env.CRON_SECRET = 'a-cron-secret-for-the-cases'

const REST = `${SUPABASE_URL}/rest/v1/`
const RESEND_ENDPOINT = 'https://api.resend.com/emails'

/** The studio's own mailbox. The cases use no other address. */
export const SEAT = 'trenton@taylorurl.com'
export const SECOND_SEAT = 'trenton+second@taylorurl.com'
export const OTHER_TENANT_SEAT = 'trenton+other@taylorurl.com'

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
export function world({ projects = [], recipients = [], deliveries = [], suppression = [] } = {}) {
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
export const stray = []

/** The messages the provider was handed, in order. */
export let handed = []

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

export const SECRETS = {
  desk: 'a-desk-secret-for-the-cases',
  shop: 'a-shop-secret-for-the-cases',
  burst: 'a-burst-secret-for-the-cases',
  capped: 'a-capped-secret-for-the-cases',
  paused: 'a-paused-secret-for-the-cases',
}

/** A project row. Each case needs its own slug: the burst window per slug lasts for the whole process. */
export function project(slug, extra = {}) {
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

export function seat(slug, email, extra = {}) {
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

const handler = (await import('../../api/notify.js')).default

/** One request, answered. The body comes parsed with its length stated, as the platform sends it. */
export async function call({
  method = 'POST',
  secret,
  slug,
  body,
  headers = {},
  address = '1.1.1.1',
}) {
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
export const post = (secret, slug, notification, extra = {}) =>
  call({ secret, slug, body: JSON.stringify(notification), ...extra })

/** Points the stand-in at a fresh world and forgets what the provider held. */
export function open(built) {
  live = built
  handed = []
  refuses = new Set()
  return live
}

/** Has the provider refuse these addresses from now on, and accept every other. */
export function refuse(addresses) {
  refuses = new Set(addresses)
}
