/**
 * Checks stored variant settings against the registry: unknown status, negative weight,
 * unknown id and a segment left with no live variant all fail silently otherwise.
 */
import { VARIANTS, WEIGHT_MAX, withSettings } from '../VariantUtility.js'
import { variantSettings } from '../../../services/outreach/sending/QueueService.js'
import { answersFrom, refused } from '../../../../scripts/outreach/database-fixture.js'
import { cases, check, finish, ok, same } from '../../../../scripts/harness/checks.js'
import { OFFLINE } from '../../../../scripts/harness/offline.js'

// Nothing here may reach the network.
globalThis.fetch = OFFLINE

/**
 * Tells which queue read a query is from the query itself, not from call order, and
 * throws on a query no fixture covers instead of handing it another read's rows.
 */
const prospectRead = state => {
  if (state.where.some(clause => clause.how === 'or')) return 'priority'
  if (state.order.some(by => by.column === 'audit_score')) return 'scored'
  if (state.order.some(by => by.column === 'created_at')) return 'filed'
  if (state.where.some(clause => clause.how === 'eq' && clause.column === 'id')) return 'one'
  throw new Error('a read of the businesses the plan does not know')
}

/**
 * A client that answers each query from a plan and records what was asked. Storage
 * reports nothing on file, so previews render with no capture.
 */
function stubDb(plan) {
  const asked = []
  const writes = []
  const answerFor = answersFrom(plan)

  const from = table => {
    const state = { table, op: 'select', payload: null, options: null, where: [], order: [] }
    const chain = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === 'then') {
            const key = `${state.op}:${state.table}`
            const role =
              state.op === 'select' && state.table === 'outreach_prospects'
                ? prospectRead(state)
                : null
            asked.push(key)
            if (state.op !== 'select') {
              writes.push({ key, payload: state.payload, options: state.options })
            }
            const answer = answerFor(key, role)
            return (resolve, reject) => Promise.resolve(answer).then(resolve, reject)
          }
          return (...args) => {
            if (state.op === 'select' && ['insert', 'update', 'upsert', 'delete'].includes(prop)) {
              state.op = prop
              state.payload = args[0] ?? null
              state.options = args[1] ?? null
            }
            if (prop === 'order') state.order.push({ column: args[0], options: args[1] ?? null })
            if (['eq', 'is', 'in', 'neq', 'lte', 'gte', 'not', 'or'].includes(prop)) {
              state.where.push({ how: prop, column: args[0], value: args[1] })
            }
            return chain
          }
        },
      }
    )
    return chain
  }

  const storage = {
    from: () => ({
      list: async () => ({ data: [], error: null }),
      getPublicUrl: path => ({ data: { publicUrl: `https://shots.example.com/${path}` } }),
    }),
  }

  return { db: { from, storage }, asked, writes }
}

/** The answer a database without the table gives. */
const ABSENT = {
  data: null,
  error: { code: '42P01', message: 'relation "outreach_variants" does not exist' },
}

check('what is stored is laid over the registry, and nothing else moves', () => {
  const laid = withSettings(VARIANTS, [{ id: 'slow-site-intro', status: 'paused', weight: 3 }])
  same(laid.length, VARIANTS.length, 'variants after the overlay')
  const changed = laid.find(one => one.id === 'slow-site-intro')
  same(changed.status, 'paused', 'the stored status')
  same(changed.weight, 3, 'the stored weight')
  same(changed.open, VARIANTS.find(one => one.id === 'slow-site-intro').open, 'the opener')
  for (const one of laid) {
    if (one.id === 'slow-site-intro') continue
    same(
      one,
      VARIANTS.find(other => other.id === one.id),
      `${one.id} after the overlay`
    )
  }
  ok(Object.isFrozen(laid) && Object.isFrozen(changed), 'the overlay can be edited')
  same(
    laid.map(one => one.id).join(','),
    VARIANTS.map(one => one.id).join(','),
    'the order after the overlay'
  )
})

check('a stored row the registry cannot use leaves the default standing', () => {
  const rows = [
    { id: 'retired-long-ago', status: 'paused', weight: 0 },
    { id: 'slow-site-intro', status: 'gone', weight: 'lots' },
    { id: 'no-site-intro', weight: -1 },
    { id: 'fair-site-intro', weight: 1.5 },
    { id: 'sound-site-intro', weight: WEIGHT_MAX + 1 },
    null,
    {},
  ]
  const laid = withSettings(VARIANTS, rows)
  same(laid.length, VARIANTS.length, 'variants after the overlay')
  for (const one of laid) {
    const shipped = VARIANTS.find(other => other.id === one.id)
    same(one.status, shipped.status, `${one.id} status`)
    same(one.weight, shipped.weight, `${one.id} weight`)
  }
  same(withSettings(VARIANTS, null).length, VARIANTS.length, 'no rows at all')
  same(withSettings(VARIANTS).length, VARIANTS.length, 'rows left out')
})

check('a database without the table answers with nothing, so the defaults stand', async () => {
  const { db } = stubDb({ 'select:outreach_variants': ABSENT })
  const rows = await variantSettings(db)
  same(rows.length, 0, 'rows read')
})

check('any other refusal of the read stops the caller', async () => {
  const { db } = stubDb({ 'select:outreach_variants': refused('the read was refused') })
  let why = null
  try {
    await variantSettings(db)
  } catch (cause) {
    why = cause.message
  }
  same(why, 'the read was refused', 'the reason given')
})

check('what is stored is read back as it was stored', async () => {
  const stored = [{ id: 'slow-site-intro', status: 'paused', weight: 2, updated_at: null }]
  const { db } = stubDb({ 'select:outreach_variants': { data: stored, error: null } })
  const rows = await variantSettings(db)
  same(rows, stored, 'the rows read')
})

await finish()

console.log(`outreach variants: ${cases.length} checks passed`)
