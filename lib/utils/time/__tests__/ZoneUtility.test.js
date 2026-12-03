/**
 * Checks that dates render in Central time no matter where the code runs, and
 * that day keys follow Central, not UTC.
 *   npm run check:central-time
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect as check, fail, finish } from '../../../../scripts/harness/checks.js'

const ELSEWHERE = ['UTC', 'Australia/Sydney', 'America/New_York']

const LATE = '2026-08-31T03:30:00Z'

const renders = source =>
  ELSEWHERE.map(zone =>
    execFileSync(process.execPath, ['--input-type=module', '-e', source], {
      env: { ...process.env, TZ: zone },
      encoding: 'utf8',
    }).trim()
  )

const agrees = (label, source) => {
  const [first, ...rest] = renders(source)
  for (const [index, other] of rest.entries()) {
    check(
      other === first,
      `${label} reads "${first}" in ${ELSEWHERE[0]} and "${other}" in ${ELSEWHERE[index + 1]}`
    )
  }
  return first
}

const day = agrees(
  'the day key',
  `import { dayIn } from './lib/utils/time/ZoneUtility.js'; console.log(dayIn('${LATE}'))`
)
check(day === '2026-08-30', `the day key put 22:30 Central under ${day} rather than 2026-08-30`)

const stamp = agrees(
  'a rendered instant',
  `import { formatInstant } from './lib/utils/time/ZoneUtility.js'
   console.log(formatInstant('${LATE}', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))`
)
check(
  /10:30 PM/.test(stamp),
  `a rendered instant came out as "${stamp}" rather than the 10:30 PM it was in Texas`
)

const sending = agrees(
  'the sending day',
  `import { dayStartsAt } from './lib/utils/outreach/sending/ScheduleUtility.js'; console.log(dayStartsAt(new Date('${LATE}')))`
)
check(
  sending.startsWith('2026-08-30'),
  `the sending day started at ${sending} rather than Central midnight on 2026-08-30`
)

// Every date render must name its zone. A helper that sets the zone covers its callers.
const ROOTS = ['src', 'lib', 'api', 'scripts', 'vite']
const SKIP = new Set(['node_modules', 'dist', 'dist-ssr'])

// Allowed exceptions, each with its reason.
const EXCEPT = new Map([
  // The database already cut these buckets in its own zone.
  ['src/utils/analytics/AnalyticsFormatUtility.js', 'buckets are cut by the database'],
  // A stored YYYY-MM-DD is a calendar day; shifting its zone moves it to the day before.
  ['src/views/portfolio/CaseStudyView.jsx', 'a calendar date, rendered from its parts'],
  // Machine formats for other parsers.
  ['vite/services/plugins/FeedPluginService.js', 'RFC-822, in GMT because the format says so'],
  ['vite/constants/routes/SiteRouteConstants.js', 'sitemap and feed stamps'],
])

const walk = dir => {
  const out = []
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) out.push(...walk(path))
    else if (/\.(js|jsx)$/.test(entry)) out.push(path)
  }
  return out
}

// toLocaleString also formats numbers; the options object tells a date call apart.
const RENDERS_A_DATE = /\.toLocale(?:Date|Time)String\s*\(/g
const DATE_FIELDS =
  /\b(?:weekday|era|year|month|day|hour|minute|second|dateStyle|timeStyle|timeZoneName)\s*:/
const MAYBE_A_DATE = /\.toLocaleString\s*\(/g

// The call's own arguments, so a date helper written just below a number format is not read as part of it.
const callAt = (source, index) => {
  const open = source.indexOf('(', index)
  let depth = 0
  for (let i = open; i < source.length; i++) {
    if (source[i] === '(') depth++
    else if (source[i] === ')' && --depth === 0) return source.slice(index, i + 1)
  }
  return source.slice(index, index + 400)
}

for (const root of ROOTS) {
  for (const path of walk(root)) {
    if (EXCEPT.has(path)) continue
    if (path === 'lib/utils/time/__tests__/ZoneUtility.test.js') continue
    const source = readFileSync(path, 'utf8')
    const sites = [
      ...[...source.matchAll(RENDERS_A_DATE)].map(match => match.index),
      ...[...source.matchAll(MAYBE_A_DATE)]
        .map(match => match.index)
        .filter(index => DATE_FIELDS.test(callAt(source, index))),
    ]
    for (const index of sites) {
      if (source.slice(index, index + 400).includes('timeZone')) continue
      const line = source.slice(0, index).split('\n').length
      fail(`${path}:${line} writes a date without naming the zone it is in`)
    }
  }
}

await finish({ hint: 'Every date a person reads is written in one zone.' })

console.log(
  'Central time holds: the day key, a rendered instant and the sending day all read ' +
    'the same from any zone, and nothing renders a date without naming one.'
)
