// No console section may draw a figure before its read answers: defaults like `|| 0` read as
// real findings and then change a second later.

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { answerFor, NOTHING_HELD } from '../FeedStateUtility.js'
import { cases, check, finish, report, same } from '../../../../scripts/harness/checks.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCANNED = [
  'src/views/console',
  'src/views/console/parts',
  'src/views/console/parts/shell',
  'src/views/console/pages/health',
  'src/views/console/pages/traffic',
  'src/views/console/pages/inbox',
  'src/views/console/pages/calls',
  'src/views/console/pages/studio',
]

check('a feed that has read nothing answers nothing', () => {
  same(answerFor(NOTHING_HELD, 'view=site&days=7'), null, 'first read')
})

check('a payload answers the query it was filed under', () => {
  const held = { key: 'view=site&days=7', value: { totals: { visitors: 12 } } }
  same(answerFor(held, 'view=site&days=7').totals.visitors, 12, 'same query')
})

check('a payload never answers a different query', () => {
  // Figures for the old window are not a partial answer for the new one.
  const held = { key: 'view=site&days=7', value: { totals: { visitors: 12 } } }
  same(answerFor(held, 'view=site&days=30'), null, 'window changed')
  same(answerFor(held, 'view=site&days=7&site=abc'), null, 'site scoped')
})

check('a failure never carries across to the next query', () => {
  const failed = { key: 'view=site&days=7', value: new Error('collector down') }
  same(answerFor(failed, 'view=site&days=30'), null, 'error is query-scoped')
})

check('loading is the absence of both, which reopens on every new query', () => {
  const held = { key: 'view=overview&days=7', value: { sites: [] } }
  const loadingFor = key => !answerFor(held, key) && !answerFor(NOTHING_HELD, key)
  same(loadingFor('view=overview&days=7'), false, 'answered')
  same(loadingFor('view=overview&days=30'), true, 'asking again')
})

const sources = SCANNED.flatMap(folder =>
  readdirSync(join(HERE, '../../../..', folder))
    .filter(name => name.endsWith('.jsx'))
    .map(name => ({ name, text: readFileSync(join(HERE, '../../../..', folder, name), 'utf8') }))
)

// Walks braces, quotes and template literals, since a regex to the next `>` stops inside `aside={`...`}`.
function openTags(text, element) {
  const found = []
  const marker = `<${element}`
  let at = text.indexOf(marker)
  while (at !== -1) {
    const after = text[at + marker.length]
    if (after === ' ' || after === '\n' || after === '>' || after === '/') {
      let i = at + marker.length
      let depth = 0
      let quote = null
      while (i < text.length) {
        const ch = text[i]
        if (quote) {
          if (ch === '\\') i += 1
          else if (ch === quote) quote = null
        } else if (ch === '"' || ch === "'" || ch === '`') quote = ch
        else if (ch === '{') depth += 1
        else if (ch === '}') depth -= 1
        else if (ch === '>' && depth === 0) break
        i += 1
      }
      found.push(text.slice(at, i + 1))
    }
    at = text.indexOf(marker, at + 1)
  }
  return found
}

// A bare interpolation like `${liveNow} open` counts as reading a figure too.
const COUNTS =
  /\.length|fullCount\(|compactCount\(|percent\(|\bcount\b|\$\{\s*(liveNow|total|matching|outstanding|sessions|visitors|pageviews)\b/

// A card given its data as a prop has no read to wait on; the enclosing component's loading flag tells them apart.
function enclosing(text, at) {
  const before = text.lastIndexOf('\nfunction ', at)
  const exported = text.lastIndexOf('\nexport default function ', at)
  const start = Math.max(before, exported)
  if (start === -1) return text
  const next = text.indexOf('\nfunction ', at)
  const nextExported = text.indexOf('\nexport default function ', at)
  const ends = [next, nextExported].filter(index => index !== -1)
  return text.slice(start, ends.length ? Math.min(...ends) : text.length)
}

const STATED = /^[A-Z][A-Z0-9_]*$/

// `scoped` disappears on every window change; `scopeName` and `siteId` outlive it.
const WINDOWED_SCOPE = /\bscoped\b/

check('every ranked list is told whether its rows have landed', () => {
  const faults = []
  for (const { name, text } of sources) {
    for (const tag of openTags(text, 'RankedList')) {
      if (!/\bloading=\{/.test(tag)) {
        faults.push(`${name}: a RankedList draws without a loading prop`)
      }
    }
  }
  report(faults)
})

check('every table body holds placeholder rows', () => {
  const faults = []
  for (const { name, text } of sources) {
    const bodies = text.split('<tbody').slice(1)
    for (const body of bodies) {
      const inner = body.slice(0, body.indexOf('</tbody>'))
      if (!inner.includes('SkeletonRows')) {
        faults.push(`${name}: a table body draws rows with no SkeletonRows branch`)
      }
    }
  }
  report(faults)
})

check('every counted aside waits for the count', () => {
  const faults = []
  for (const { name, text } of sources) {
    for (const tag of [...openTags(text, 'Panel'), ...openTags(text, 'SidePanel')]) {
      const aside = tag.match(/aside=\{([\s\S]*?)\}\s*(?:\n|[a-zA-Z]|\/?>)/)
      if (!aside) continue
      const counted = aside[1].replace(/\b\w+\(([^)]*)\)/g, (whole, argument) =>
        STATED.test(argument.trim()) ? '' : whole
      )
      if (!COUNTS.test(counted)) continue
      if (/\bloading=\{/.test(tag)) continue
      // Some heads also wait on a feed being down and show their own wait state.
      if (/\bloading\b/.test(aside[1])) continue
      if (!/\bloading\b/.test(enclosing(text, text.indexOf(tag)))) continue
      faults.push(
        `${name}: a Panel states a counted aside with no loading prop -> ${aside[1].trim().slice(0, 60)}`
      )
    }
  }
  report(faults)
})

check('every section that reads the console reads its loading flag too', () => {
  // Only sections that take figures from the context need the flag; reading it for scope alone does not.
  const FIGURES = /\b(detail|totals|sites|liveSites|liveNow|liveForSite|overview)\b/
  const faults = []
  for (const { name, text } of sources) {
    const taken = text.match(/const \{([^}]*)\} = useConsole\(\)/)
    if (!taken || !FIGURES.test(taken[1])) continue
    if (!/\bloading\b/.test(text)) {
      faults.push(`${name}: takes figures out of the console context without a loading flag`)
    }
  }
  report(faults)
})

check('no section decides which site it is answering for from the window', () => {
  // Branching on `scoped` makes a section fall back to account-wide figures whenever the window moves.
  const faults = []
  for (const { name, text } of sources) {
    const taken = text.match(/const \{([^}]*)\} = useConsole\(\)/)
    if (!taken || !WINDOWED_SCOPE.test(taken[1])) continue
    const branching = /\bscoped\s*\?/.test(text) || /if \(scoped\)/.test(text)
    if (branching && !/\b(siteId|scopeName)\b/.test(taken[1])) {
      faults.push(`${name}: branches on the window's own row instead of the scope`)
    }
  }
  report(faults)
})

const passed = await finish({ listed: true })
console.log(`\n${passed}/${cases.length} passed`)
