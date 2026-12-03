// A fake database for the outreach checks. Answers come from a plan beside each case, and every
// query is recorded, since the checks are about which queries ran.
import { ok } from '../harness/checks.js'

/**
 * Answers a query from a plan keyed like `select:outreach_messages`. A list serves one entry per
 * query, the last repeating; a role key such as `:due` wins over the plain key. Unnamed: no rows.
 */
export function answersFrom(plan) {
  const pending = new Map()
  return (key, role = null) => {
    const named = role === null ? null : `${key}:${role}`
    const at = named !== null && plan[named] !== undefined ? named : key
    const planned = plan[at]
    if (planned === undefined) return { data: [], error: null, count: 0 }
    if (!Array.isArray(planned)) return planned
    const call = pending.get(at) ?? 0
    pending.set(at, call + 1)
    return planned[Math.min(call, planned.length - 1)]
  }
}

/** A refusal shaped the way a Supabase client reports one. */
export const refused = what => ({ data: null, error: { message: what } })

// Fails the case unless a refusal's answer explains itself instead of echoing `what`, which
// belongs in the log.
export function answersInItsOwnWords(answer, what) {
  ok(!answer.body.error.includes(what), `the driver is not quoted: ${answer.body.error}`)
  ok(
    /^[A-Z].*[.?]$/.test(answer.body.error),
    `the reason reads as a sentence: ${answer.body.error}`
  )
}

/** A page of rows, shaped the way a Supabase read answers with one. */
export const rows = data => ({ data, error: null, count: data.length })

// A bucket that already holds every capture, so no picture is fetched.
export const captureOnFile = {
  from: () => ({
    list: async (_, { search }) => ({ data: [{ name: search }], error: null }),
    getPublicUrl: path => ({ data: { publicUrl: `https://shots.example.com/${path}` } }),
    upload: async () => ({ error: null }),
  }),
}

/**
 * A client that answers from a plan and records every query. Filters and column lists are
 * recorded, not applied, because they are what the checks assert.
 */
export function stubDb(plan) {
  const queries = []
  const answerFor = answersFrom(plan)

  const from = table => {
    const query = { table, op: 'select', payload: null, filters: [] }
    const chain = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === 'then') {
            query.key = `${query.op}:${query.table}`
            queries.push(query)
            const answer = answerFor(query.key)
            return (resolve, reject) => Promise.resolve(answer).then(resolve, reject)
          }
          return (...args) => {
            if (query.op === 'select' && ['insert', 'update', 'upsert', 'delete'].includes(prop)) {
              query.op = prop
              query.payload = args[0] ?? null
            } else if (prop === 'select' && query.op === 'select') {
              query.columns = String(args[0] ?? '')
                .split(',')
                .map(column => column.trim())
            } else if (
              ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'in', 'is', 'not', 'or', 'ilike'].includes(
                prop
              )
            ) {
              query.filters.push([prop, ...args])
            }
            return chain
          }
        },
      }
    )
    return chain
  }

  return { db: { from }, queries }
}

/** Every query `stubDb` was asked, of one kind against one table. */
export const asked = (queries, key) => queries.filter(query => query.key === key)

/** Whether a query carried a filter naming this column, at this operator. */
export const filtered = (query, op, column, value) =>
  query.filters.some(
    ([kind, ...args]) =>
      kind === op && args[0] === column && (value === undefined || args[1] === value)
  )
