#!/usr/bin/env node
// Every literal a route writes must pass its column's CHECK constraint in db-constraints.json; the
// test database accepts any string. Run: npm run check:db-values

import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSnapshot, readValueList } from '../../../../scripts/db/db-constraints.js'
import { fail, finish } from '../../../../scripts/harness/checks.js'
import { filesUnder } from '../../../../scripts/harness/files.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '../../../..')

/** Where code that talks to the database lives. */
const ROUTES = ['api', 'lib', 'src']

/** Calls that carry a row; selects are not read. */
const WRITES = ['insert', 'update', 'upsert']

/**
 * Job runners, and the runs table each one opens a row in. A runner is handed `job: '<name>'` and
 * writes it as `{ job }`, which no reader of `.insert({...})` can see, so the name is read here
 * instead. The triggers job never recorded a run for five weeks because of that blind spot.
 */
const RUNNERS = { runJob: 'outreach_runs', runNewBusinessJob: 'new_business_runs' }

let checked = 0
let dynamic = 0

// Characters of `text` from `from` on that sit outside strings and templates.
// Every reader below goes through this, so quoted braces and commas never mislead them.
function* unquoted(text, from = 0) {
  let quote = null
  for (let at = from; at < text.length; at += 1) {
    const char = text[at]
    if (quote) {
      if (char === '\\') at += 1
      else if (char === quote) quote = null
      continue
    }
    if (char === "'" || char === '"' || char === '`') quote = char
    else yield [at, char]
  }
}

/**
 * Every character of `text` outside strings, templates and brackets, with where
 * it sits. A bracket is stepped over along with everything inside it.
 */
function* topLevel(text) {
  let depth = 0
  for (const [at, char] of unquoted(text)) {
    if ('([{'.includes(char)) depth += 1
    else if (')]}'.includes(char)) depth -= 1
    else if (depth === 0) yield [at, char]
  }
}

/**
 * The object literal starting at `open`, as written. Tracks quoting, so braces
 * inside strings do not end it early.
 *
 * @returns {string | null} The literal with its braces, or null if it never closes.
 */
function objectAt(text, open) {
  let depth = 0
  for (const [at, char] of unquoted(text, open)) {
    if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) return text.slice(open, at + 1)
    }
  }
  return null
}

// The top-level `key: value` pairs of an object literal; commas and colons inside
// nested values do not count.
function entriesOf(objectText) {
  const body = objectText.slice(1, -1)
  const entries = []
  let start = 0

  const push = end => {
    const piece = body.slice(start, end).trim()
    if (!piece || piece.startsWith('...')) return
    let colon = -1
    for (const [at, char] of topLevel(piece)) {
      if (char === ':') {
        colon = at
        break
      }
    }
    // A shorthand entry names a variable, which is not a literal to read.
    if (colon === -1) return
    entries.push({
      key: piece
        .slice(0, colon)
        .trim()
        .replace(/^['"]|['"]$/g, ''),
      value: piece.slice(colon + 1).trim(),
    })
  }

  for (const [at, char] of topLevel(body)) {
    if (char === ',') {
      push(at)
      start = at + 1
    }
  }
  push(body.length)
  return entries
}

// Every uppercase `NAME = 'value'` constant, since most writes name a constant.
// A name declared twice with different values is dropped rather than guessed.
function constantsIn(files) {
  const seen = new Map()
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    for (const [, name, value] of text.matchAll(
      /(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*'((?:[^'\\]|\\.)*)'/g
    )) {
      const held = seen.get(name)
      if (held === undefined) seen.set(name, value)
      else if (held !== value) seen.set(name, null)
    }
  }
  return seen
}

// Splits a ternary on its top-level `?` and `:`; the piece after each `?` is a
// test, and only the remaining pieces are written to the column.
function valuePositions(expression) {
  const pieces = []
  let start = 0
  for (const [at, char] of topLevel(expression)) {
    if (char === '?' || char === ':') {
      pieces.push({ text: expression.slice(start, at).trim(), followedBy: char })
      start = at + 1
    }
  }
  pieces.push({ text: expression.slice(start).trim(), followedBy: null })
  return pieces.filter(piece => piece.followedBy !== '?').map(piece => piece.text)
}

/**
 * The values an expression can write, or null when any is computed at run time
 * (those are counted as unread). Null is skipped: a CHECK never rejects null.
 *
 * @returns {string[] | null}
 */
function literalsIn(expression) {
  const values = []
  for (const piece of valuePositions(expression)) {
    const bare = piece.replace(/^\(+|\)+$/g, '').trim()
    if (bare === '' || bare === 'null' || bare === 'undefined') continue

    const string = bare.match(/^'((?:[^'\\]|\\.)*)'$|^"((?:[^"\\]|\\.)*)"$/)
    if (string) {
      values.push(string[1] ?? string[2])
      continue
    }

    if (/^[A-Z][A-Z0-9_]*$/.test(bare)) {
      const held = CONSTANTS.get(bare)
      if (held == null) return null
      values.push(held)
      continue
    }

    return null
  }
  return values.length > 0 ? values : null
}

/** Every source file that could carry a write. */
const FILES = ROUTES.flatMap(dir => {
  try {
    return filesUnder(join(ROOT, dir), /\.jsx?$/).filter(file => !file.includes('/__tests__/'))
  } catch {
    return []
  }
})

const CONSTANTS = constantsIn(FILES)

const { columns, raw } = loadSnapshot()

// Re-parses each snapshot definition and compares it to its stored value set, so
// a snapshot edited by hand to make the check pass is caught.
for (const [table, byColumn] of Object.entries(raw.columns ?? {})) {
  for (const [column, held] of Object.entries(byColumn)) {
    const again = readValueList(held.definition)
    const agrees =
      again &&
      again.column === column &&
      again.allows.length === held.allows.length &&
      again.allows.every(value => held.allows.includes(value))
    if (!agrees) {
      fail(
        `${table}.${column}: the snapshot's list does not follow from the definition beside it. ` +
          `Refresh it rather than editing it: npm run refresh:db-constraints`
      )
    }
  }
}

{
  for (const file of FILES) {
    const text = readFileSync(file, 'utf8')
    const where = relative(ROOT, file)
    const from = /\.from\(\s*['"]([A-Za-z0-9_]+)['"]\s*\)/g

    for (const hit of text.matchAll(from)) {
      const table = hit[1]
      const after = hit.index + hit[0].length
      // Stop at the next table name, or one route's row gets checked against another's table.
      const next = text.slice(after).search(/\.from\(\s*['"]/)
      const chain = text.slice(after, next === -1 ? text.length : after + next)

      const call = chain.match(new RegExp(`\\.(${WRITES.join('|')})\\(`))
      if (!call) continue

      const opens = chain.indexOf('{', call.index + call[0].length)
      if (opens === -1) continue
      // Only a brace right after the paren is a literal; a named payload cannot be read.
      if (chain.slice(call.index + call[0].length, opens).trim() !== '') continue

      const object = objectAt(chain, opens)
      if (!object) continue

      for (const entry of entriesOf(object)) {
        const held = columns.get(`${table}.${entry.key}`)
        if (!held) continue

        const literals = literalsIn(entry.value)
        if (!literals) {
          dynamic += 1
          continue
        }

        for (const value of literals) {
          checked += 1
          if (held.allows.includes(value)) continue
          fail(
            `${where}: ${table}.${entry.key} is written '${value}', which ${held.constraint} refuses. ` +
              `It takes ${held.allows.map(one => `'${one}'`).join(', ')}.`
          )
        }
      }
    }
  }
}

/**
 * Every job name handed to a runner in `text`, as `[runner, name]`. A name built at run time is
 * returned as null so the caller can count it rather than pass it.
 */
export function jobNamesIn(text) {
  const found = []
  for (const runner of Object.keys(RUNNERS)) {
    const call = new RegExp(`\\b${runner}\\(`, 'g')
    for (const hit of text.matchAll(call)) {
      const opens = text.indexOf('{', hit.index + hit[0].length)
      if (opens === -1) continue
      if (text.slice(hit.index + hit[0].length, opens).trim() !== '') continue
      const object = objectAt(text, opens)
      if (!object) continue
      const entry = entriesOf(object).find(one => one.key === 'job')
      if (!entry) continue
      const literals = literalsIn(entry.value)
      if (!literals) {
        found.push([runner, null])
        continue
      }
      for (const value of literals) found.push([runner, value])
    }
  }
  return found
}

{
  for (const file of FILES) {
    const where = relative(ROOT, file)
    for (const [runner, name] of jobNamesIn(readFileSync(file, 'utf8'))) {
      const table = RUNNERS[runner]
      const held = columns.get(`${table}.job`)
      if (!held) continue
      if (name === null) {
        dynamic += 1
        continue
      }
      checked += 1
      if (held.allows.includes(name)) continue
      fail(
        `${where}: ${runner} is handed job '${name}', which ${held.constraint} on ${table} refuses, ` +
          `so the job cannot open a run and never does any work. It takes ` +
          `${held.allows.map(one => `'${one}'`).join(', ')}.`
      )
    }
  }
}

if (process.argv.includes('--self-test')) {
  // Replays a real bug: the old constraint allowed only 'opt_out' while a route wrote
  // 'auto_reply'. The check must catch it.
  const before = readValueList("CHECK ((intent = 'opt_out'::text))")
  const writes = literalsIn("asked.optOut ? 'opt_out' : machine.auto ? 'auto_reply' : null")
  const refused = writes.filter(value => !before.allows.includes(value))
  if (refused.join() !== 'auto_reply') {
    fail(`self-test: expected 'auto_reply' to be refused, got ${JSON.stringify(refused)}`)
  }
  const now = readValueList(
    "CHECK (((intent IS NULL) OR (intent = ANY (ARRAY['opt_out'::text, 'auto_reply'::text]))))"
  )
  if (writes.some(value => !now.allows.includes(value))) {
    fail('self-test: the widened constraint should accept both values')
  }

  // Replays the triggers bug: the runner is handed a job name the runs table refused, and the name
  // reaches the row as `{ job }`, which the write reader above cannot see.
  const handed = jobNamesIn(`await runJob({
    request,
    response,
    job: 'triggers',
    work: async ({ db, counts }) => {
      await db.from('outreach_runs').update({ note: 'a, b' }).eq('id', 1)
      return { note: 'done' }
    },
  })`)
  if (handed.length !== 1 || handed[0][0] !== 'runJob' || handed[0][1] !== 'triggers') {
    fail(`self-test: expected one runJob job name 'triggers', got ${JSON.stringify(handed)}`)
  }
  const jobsBefore = readValueList(
    "CHECK ((job = ANY (ARRAY['source'::text, 'enrich'::text, 'audit'::text])))"
  )
  if (jobsBefore.allows.includes('triggers')) {
    fail('self-test: the constraint as it stood should refuse triggers')
  }
  await finish()
  console.log(
    'check-db-values self-test: the constraint as it stood refuses auto_reply; as widened it does not.'
  )
}

await finish()

console.log(
  `check-db-values: ${checked} written values across ${columns.size} constrained columns all stand, ` +
    `${dynamic} built at run time and not read.`
)
