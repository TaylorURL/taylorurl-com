// Reads the database's CHECK constraints into the value sets each column allows, so
// `DBClientService.Values.test.js` can catch code writing a value the database would reject.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))

/** Where the snapshot of the live schema's constraints is kept. */
export const SNAPSHOT = join(HERE, 'db-constraints.json')

/** The query the snapshot is taken with, held here so a refresh cannot drift. */
export const CONSTRAINT_QUERY = `select rel.relname as table_name,
       con.conname as constraint_name,
       pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class rel on rel.oid = con.conrelid
join pg_namespace ns on ns.oid = rel.relnamespace
where ns.nspname = 'public' and con.contype = 'c'
order by rel.relname, con.conname`

/**
 * The values a constraint allows, read from `col = ANY (ARRAY[...])` or `col = '...'`, with or
 * without `IS NULL OR`. Every clause must name the same column.
 *
 * @param {string} definition - `pg_get_constraintdef` output.
 * @returns {{column: string, allows: string[]} | null} The column and what it takes, or null.
 */
export function readValueList(definition) {
  const found = new Map()

  const add = (column, values) => {
    const held = found.get(column) ?? []
    found.set(column, held.concat(values))
  }

  const list = /(\w+)\s*=\s*ANY\s*\(\s*ARRAY\[([^\]]*)\]/g
  for (const [, column, body] of definition.matchAll(list)) {
    add(
      column,
      [...body.matchAll(/'((?:[^']|'')*)'/g)].map(hit => hit[1].replace(/''/g, "'"))
    )
  }

  const single = /(\w+)\s*=\s*'((?:[^']|'')*)'::text/g
  for (const [, column, value] of definition.matchAll(single)) {
    add(column, [value.replace(/''/g, "'")])
  }

  if (found.size !== 1) return null
  const [column, values] = [...found][0]
  if (values.length === 0) return null

  // A clause about another column makes this a rule about a pair, not a list of values for one.
  const named = new Set()
  for (const [, other] of definition.matchAll(/\b(\w+)\s+IS\s+(?:NOT\s+)?NULL/g)) named.add(other)
  for (const [, other] of definition.matchAll(/\b(\w+)\s*(?:<>|>=|<=|=|<|>)\s*(?:'|ANY|\d)/g)) {
    named.add(other)
  }
  named.delete(column)
  if (named.size > 0) return null

  return { column, allows: [...new Set(values)] }
}

/**
 * The snapshot, keyed for lookup rather than for reading.
 *
 * @param {string} [path] - The file to read, for a test driving its own.
 * @returns {{columns: Map<string, {allows: string[], constraint: string}>, raw: object}}
 *   `columns` is keyed `table.column`.
 */
export function loadSnapshot(path = SNAPSHOT) {
  const raw = JSON.parse(readFileSync(path, 'utf8'))
  const columns = new Map()
  for (const [table, byColumn] of Object.entries(raw.columns ?? {})) {
    for (const [column, held] of Object.entries(byColumn)) {
      columns.set(`${table}.${column}`, held)
    }
  }
  return { columns, raw }
}

/**
 * The snapshot for a set of constraint rows, shared with the refresh so a hand-edited file is
 * caught.
 * @param {Array<{table_name: string, constraint_name: string, definition: string}>} rows
 * @returns {object} The snapshot document.
 */
export function buildSnapshot(rows) {
  const columns = {}
  const unread = []

  for (const row of [...rows].sort((a, b) =>
    `${a.table_name}.${a.constraint_name}`.localeCompare(`${b.table_name}.${b.constraint_name}`)
  )) {
    const read = readValueList(row.definition)
    if (!read) {
      unread.push({
        table: row.table_name,
        constraint: row.constraint_name,
        definition: row.definition,
      })
      continue
    }
    columns[row.table_name] ??= {}
    columns[row.table_name][read.column] = {
      constraint: row.constraint_name,
      allows: read.allows,
      definition: row.definition,
    }
  }

  return {
    note: 'Taken from the live schema. Refresh with: npm run refresh:db-constraints',
    schema: 'public',
    columns,
    unread,
  }
}
