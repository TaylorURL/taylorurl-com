#!/usr/bin/env node
// Retakes the constraint snapshot: `--query` prints the query; pipe its JSON result back in.
// Run it whenever the constraints change. It opens no database connection, so it needs no standing key.

import { readFileSync, writeFileSync } from 'node:fs'
import { format, resolveConfig } from 'prettier'
import { buildSnapshot, CONSTRAINT_QUERY, SNAPSHOT } from './DBConstraintService.js'

if (process.argv.includes('--query')) {
  console.log(CONSTRAINT_QUERY)
  process.exit(0)
}

if (process.stdin.isTTY) {
  console.error(
    'Nothing on stdin. Run with --query for the query, then pipe its JSON result back in.'
  )
  process.exit(2)
}

let rows
try {
  rows = JSON.parse(readFileSync(0, 'utf8'))
} catch (cause) {
  console.error(`That is not JSON: ${cause.message}`)
  process.exit(2)
}

// An empty answer is a failed query, not a schema with no constraints. Writing it would empty the
// snapshot and let every check pass against nothing.
if (!Array.isArray(rows) || rows.length === 0) {
  console.error('No constraints in that answer, which is not a schema. Nothing written.')
  process.exit(1)
}

const missing = rows.find(row => !row?.table_name || !row?.constraint_name || !row?.definition)
if (missing) {
  console.error('A row is missing table_name, constraint_name or definition. Nothing written.')
  process.exit(1)
}

const snapshot = buildSnapshot(rows)

// Formatted with the repository's config so `format:check` passes on a refreshed snapshot.
const style = (await resolveConfig(SNAPSHOT)) ?? {}
writeFileSync(SNAPSHOT, await format(JSON.stringify(snapshot), { ...style, parser: 'json' }))

const read = Object.values(snapshot.columns).reduce((n, held) => n + Object.keys(held).length, 0)
console.log(
  `Snapshot written: ${rows.length} constraints, ${read} of them value lists a route can be held to, ` +
    `${snapshot.unread.length} carried as definitions only.`
)
