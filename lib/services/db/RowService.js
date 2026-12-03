/**
 * Reads a whole table page by page. A plain select silently stops at the
 * project's 1000-row ceiling, so totals built on it go quietly wrong. Queries are
 * passed as functions because a builder cannot be ranged twice.
 */

/** Rows per page; matches the ceiling one answer stops at. */
export const PAGE_ROWS = 1000

// Pages in flight at once. More than the project serves at a time just queue and
// burn their deadline waiting.
export const PAGES_AT_ONCE = 4

// One page of a read. With `{ count: 'exact' }` on the select, every page also
// carries the total row count; otherwise `count` is null.
async function pageOf(build, from, size) {
  const { data, error, count } = await build().range(from, from + size - 1)
  if (error) throw error
  const rows = data || []
  return { rows, short: rows.length < size, count: Number.isInteger(count) ? count : null }
}

/**
 * Every row a query selects, up to `max`. When the first page gives a count, the
 * rest are read `atOnce` pages at a time. The count is only a hint: reading still
 * goes on until a page comes back short.
 *
 * @param {() => object} build Returns a fresh query, unranged.
 * @param {{max?: number, pageSize?: number, atOnce?: number}} [bounds]
 * @returns {Promise<{rows: object[], complete: boolean}>} `complete` is false
 *   only where the ceiling stopped the read with rows still to come.
 */
export async function readAll(
  build,
  { max = 50_000, pageSize = PAGE_ROWS, atOnce = PAGES_AT_ONCE } = {}
) {
  const rows = []
  let from = 0
  const wide = Math.max(1, atOnce)

  const first = await pageOf(build, 0, Math.min(pageSize, max))
  rows.push(...first.rows)
  if (first.short) return { rows, complete: true }
  from = rows.length

  if (first.count !== null && first.count > from && from < max) {
    const until = Math.min(first.count, max)
    // Pages are asked for whole, not cut to the count, so the last one comes back
    // short and ends the read; a full last page would need another to confirm.
    let ended = false
    while (from < until && !ended) {
      const asks = []
      for (let at = from; at < until && asks.length < wide; at += pageSize) {
        const size = Math.min(pageSize, max - at)
        asks.push(pageOf(build, at, size))
        from = at + size
      }
      const pages = await Promise.all(asks)
      for (const page of pages) rows.push(...page.rows)
      // A short page means the set ended; no further round.
      ended = pages.some(page => page.short)
    }
    if (ended) return { rows, complete: true }
  }

  for (; from < max; from += pageSize) {
    const page = await pageOf(build, from, Math.min(pageSize, max - from))
    rows.push(...page.rows)
    if (page.short) return { rows, complete: true }
  }
  return { rows, complete: false }
}

/** Whether an error says a table is missing, in Postgres's or PostgREST's wording. */
export function tableMissing(error) {
  const code = error?.code || ''
  if (code === '42P01' || code === 'PGRST205' || code === 'PGRST106') return true
  return /does not exist|could not find the table/i.test(error?.message || '')
}

/** Whether an error says a column is missing, as a read ahead of its migration gets. */
export function columnMissing(error) {
  const code = error?.code || ''
  if (code === '42703' || code === 'PGRST204') return true
  return /column .* does not exist|could not find the .* column/i.test(error?.message || '')
}

/**
 * How many rows a query selects, without fetching them. Exact at any table size.
 *
 * @param {object} query A query with `count: 'exact', head: true` set.
 * @returns {Promise<number>}
 */
export async function countOf(query) {
  const { count, error } = await query
  if (error) throw error
  return count ?? 0
}
