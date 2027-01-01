// Small helpers for reading the database: a missing table, and a row count without the rows.

/** Whether an error says a table is missing, in Postgres's or PostgREST's wording. */
export function tableMissing(error) {
  const code = error?.code || ''
  if (code === '42P01' || code === 'PGRST205' || code === 'PGRST106') return true
  return /does not exist|could not find the table/i.test(error?.message || '')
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

/**
 * Narrows an update to a row whose column still holds the value read, so a write that raced
 * another matches nothing. Ask for the rows back with `select`: an empty list means it lost.
 */
export function stillHolding(query, column, value) {
  return value === null || value === undefined ? query.is(column, null) : query.eq(column, value)
}
