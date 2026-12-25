// Two tenants and a fake database client holding them, for the checks that hand the notifications
// endpoint its database directly.
import { digestOf, sameIgnoringCase } from './notify-fixture.js'

export const DESK_SECRET = 'a-project-secret-for-the-cases'
const SHOP_SECRET = 'another-project-secret-for-the-cases'

/** Two fake tenants, so every case also checks that one project can't reach the other. */
export const DESK = {
  id: 'project-desk',
  slug: 'desk',
  name: 'Example Desk',
  from_name: 'Example Desk',
  from_address: 'notifications@taylorurl.com',
  reply_to: 'trenton@taylorurl.com',
  accent: '#4b45d4',
  mark_url: '/site-icons/example.com.png',
  mark_ground: 'light',
  site_url: 'https://www.example.com',
  link_label: 'Open The Desk',
  footer_line: 'Example Desk · example.com',
  burst_limit: 12,
  daily_limit: 120,
  active: true,
}

export const SHOP = {
  ...DESK,
  id: 'project-shop',
  slug: 'shop',
  name: 'Example Shop',
  from_name: 'Example Shop',
  footer_line: 'Example Shop · example.org',
  site_url: 'https://www.example.org',
}

function passes(row, [kind, column, a, b]) {
  if (kind === 'eq') return sameIgnoringCase(row[column], a)
  if (kind === 'in') return a.some(value => sameIgnoringCase(row[column], value))
  if (kind === 'gte') return String(row[column]) >= String(a)
  if (kind === 'lt') return String(row[column]) < String(a)
  if (kind === 'is') return a === null ? row[column] === null || row[column] === undefined : false
  if (kind === 'not') return b === null ? row[column] !== null && row[column] !== undefined : false
  // Reading the `or` group as one filter would answer every retake yes.
  if (kind === 'or') return a.split(',').some(clause => holds(row, clause))
  return true
}

/** One `column.operator.value` clause of an `or` group, against one row. */
function holds(row, clause) {
  const at = clause.indexOf('.')
  const column = clause.slice(0, at)
  const read = expression => {
    if (expression.startsWith('not.')) return !read(expression.slice(4))
    const cut = expression.indexOf('.')
    const operator = cut === -1 ? expression : expression.slice(0, cut)
    const value = cut === -1 ? '' : expression.slice(cut + 1)
    if (operator === 'is') return value === 'null' ? row[column] == null : Boolean(row[column])
    if (operator === 'lt') return String(row[column] ?? '') < value
    if (operator === 'gte') return String(row[column] ?? '') >= value
    if (operator === 'eq') return sameIgnoringCase(String(row[column] ?? ''), value)
    return false
  }
  return read(clause.slice(at + 1))
}

/**
 * A fake database client answering only the calls the endpoint makes. It enforces the ledger's unique pair:
 * accepting a second claim would let a double send pass every case.
 */
export function stubDb(state) {
  return {
    from(name) {
      if (state.missing && state.missing.includes(name)) return refusing(name)

      const rows = state.tables[name] || (state.tables[name] = [])
      const unique = (state.unique || {})[name]
      const filters = []
      let mode = 'select'
      let payload = null
      let counting = false
      let single = false

      const run = () => {
        if (mode === 'insert') {
          if (
            unique &&
            rows.some(row => unique.every(column => sameIgnoringCase(row[column], payload[column])))
          ) {
            return { data: null, error: { code: '23505', message: 'duplicate key value' } }
          }
          const held = {
            id: `${name}-${rows.length + 1}`,
            created_at: new Date().toISOString(),
            claimed_at: new Date().toISOString(),
            sent_at: null,
            failed_at: null,
            error: null,
            ...payload,
          }
          rows.push(held)
          return single
            ? { data: { id: held.id }, error: null }
            : { data: [{ id: held.id }], error: null }
        }

        const hit = rows.filter(row => filters.every(filter => passes(row, filter)))
        if (mode === 'update') {
          for (const row of hit) Object.assign(row, payload)
          return { data: hit.map(row => ({ id: row.id })), error: null }
        }
        if (counting) return { count: hit.length, data: null, error: null }
        if (single) return { data: hit[0] ?? null, error: null }
        return { data: hit, error: null }
      }

      const builder = {
        select(_columns, options) {
          counting = Boolean(options && options.count)
          return builder
        },
        insert(row) {
          mode = 'insert'
          payload = row
          return builder
        },
        update(patch) {
          mode = 'update'
          payload = patch
          return builder
        },
        eq: (column, value) => (filters.push(['eq', column, value]), builder),
        in: (column, values) => (filters.push(['in', column, values]), builder),
        gte: (column, value) => (filters.push(['gte', column, value]), builder),
        is: (column, value) => (filters.push(['is', column, value]), builder),
        not: (column, operator, value) => (filters.push(['not', column, operator, value]), builder),
        or: group => (filters.push(['or', null, group.replace(/^\(|\)$/g, '')]), builder),
        order: () => builder,
        limit: () => builder,
        maybeSingle() {
          single = true
          return builder
        },
        then: (onDone, onFail) => Promise.resolve(run()).then(onDone, onFail),
      }
      return builder
    },
  }
}

/** A table the migration has not created yet, refusing the way Postgres does. */
function refusing(name) {
  const answer = {
    data: null,
    count: null,
    error: { code: '42P01', message: `relation "public.${name}" does not exist` },
  }
  const builder = new Proxy(
    {
      then: (onDone, onFail) => Promise.resolve(answer).then(onDone, onFail),
    },
    {
      get(target, key) {
        if (key in target) return target[key]
        return () => builder
      },
    }
  )
  return builder
}

export function freshState(extra = {}) {
  return {
    unique: { notify_deliveries: ['project_id', 'idempotency_key'] },
    tables: {
      notify_projects: [
        { ...DESK, secret_sha256: digestOf(DESK_SECRET) },
        { ...SHOP, secret_sha256: digestOf(SHOP_SECRET) },
      ],
      notify_recipients: [
        {
          id: 'r1',
          project_id: DESK.id,
          email: 'trenton@taylorurl.com',
          name: 'Trenton Taylor',
          min_severity: 'info',
          active: true,
          created_at: '2026-01-01T00:00:00.000Z',
        },
      ],
      notify_deliveries: [],
      suppression: [],
    },
    ...extra,
  }
}
