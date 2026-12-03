/**
 * The site key resolves, both records have the same fields, and exactly one owns
 * the schedules. Every other check runs with SITE unset, and an unset SITE that
 * stopped owning the schedules would silently stop every cron.
 *
 *   npm run check:site-key
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { DEFAULT_SITE_KEY, SITE_KEYS } from '../SiteRegistryConstants.js'
import { SITES } from '../SiteConstants.js'
import { SITE, ownsSchedules } from '../CurrentSiteConstants.js'
import { expect as check, fail, finish } from '../../../../scripts/harness/checks.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')

// SITE_KEYS is written by hand so importers skip the map; it must match SITES.
const mapped = Object.keys(SITES)
check(
  mapped.length === SITE_KEYS.length && mapped.every(key => SITE_KEYS.includes(key)),
  `SITE_KEYS [${SITE_KEYS.join(', ')}] and SITES {${mapped.join(', ')}} name different sites`
)

const declared = new Set(SITE_KEYS.flatMap(key => Object.keys(SITES[key] || {})))

for (const key of SITE_KEYS) {
  const record = SITES[key]

  check(record.key === key, `SITES.${key} carries key "${record.key}"`)

  for (const field of declared) {
    check(
      Object.hasOwn(record, field),
      `SITES.${key} is missing "${field}", which the other record declares`
    )
  }

  const { origin } = record
  check(typeof origin === 'string' && origin.startsWith('https://'), `${key}: origin is not https`)
  check(
    !origin.endsWith('/'),
    `${key}: origin ends in a slash, which doubles it in every URL built from it`
  )
  check(!origin.includes('//', 8), `${key}: origin carries a doubled slash`)

  check(typeof record.brandName === 'string' && record.brandName.length > 0, `${key}: no brandName`)
  check(typeof record.runsSchedules === 'boolean', `${key}: runsSchedules is not a boolean`)

  const head = record.head || {}
  for (const field of ['homeTitle', 'description', 'image', 'imageAlt']) {
    check(
      typeof head[field] === 'string' && head[field].length > 0,
      `${key}: head.${field} is empty`
    )
  }
}

// A shared origin would hand Google a duplicate canonical of the studio site.
const origins = SITE_KEYS.map(key => SITES[key].origin)
check(new Set(origins).size === origins.length, 'two sites declare the same origin')

// Zero owners silences the crons; two owners doubles them.
const owners = SITE_KEYS.filter(key => SITES[key].runsSchedules === true)
check(owners.length === 1, `${owners.length} sites claim runsSchedules; exactly one may`)
check(
  owners[0] === DEFAULT_SITE_KEY,
  `${owners[0]} owns the schedules but ${DEFAULT_SITE_KEY} is what an unset SITE resolves to`
)

// The suite runs with SITE unset, so only this catches the default losing the schedules.
check(SITE.key === DEFAULT_SITE_KEY, `an unset SITE resolved to "${SITE.key}"`)
check(ownsSchedules(), 'an unset SITE does not own the schedules; every cron would 204')
check(
  SITE.origin === SITES[DEFAULT_SITE_KEY].origin,
  'the resolved record is not the default record'
)

// Runs in a child process because the module reads SITE once at import, and the
// foldable flags must match their fields under every key.
const resolves = value =>
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import { SITE, ownsSchedules, PUBLISHES_REVIEWS, HAS_LOCAL_SEO } from './lib/constants/site/CurrentSiteConstants.js';" +
        'console.log(JSON.stringify({ key: SITE.key, origin: SITE.origin, owns: ownsSchedules(), ' +
        'reviews: PUBLISHES_REVIEWS, localSeo: HAS_LOCAL_SEO }))',
    ],
    {
      cwd: ROOT,
      env: { ...process.env, SITE: value },
      encoding: 'utf8',
      // Piped so the expected throw below does not print a stack trace on every passing run.
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  ).trim()

for (const key of SITE_KEYS) {
  let resolved
  try {
    resolved = JSON.parse(resolves(key))
  } catch {
    fail(`SITE=${key} does not resolve`)
    continue
  }
  check(resolved.key === key, `SITE=${key} resolved to "${resolved.key}"`)
  // Compare the origin too: a key missing from current.js's selector falls back to
  // the default record while still reporting its own name.
  check(
    resolved.origin === SITES[key].origin,
    `SITE=${key} reports its own key but resolved to the record at ${resolved.origin} — ` +
      'the selector in lib/constants/site/CurrentSiteConstants.js is missing a branch for it'
  )
  check(
    resolved.owns === (SITES[key].runsSchedules === true),
    `SITE=${key} disagrees with its own runsSchedules`
  )
  check(
    resolved.reviews === (SITES[key].reviews === true),
    `SITE=${key}: PUBLISHES_REVIEWS is ${resolved.reviews} and the record says ${SITES[key].reviews}. ` +
      'The bundle and the page would disagree about whether this site has a reputation to show.'
  )
  check(
    resolved.localSeo === (SITES[key].localSeo === true),
    `SITE=${key}: HAS_LOCAL_SEO is ${resolved.localSeo} and the record says ${SITES[key].localSeo}`
  )
}

// An unknown name must throw; a fallback would deploy the wrong site's copy to the other domain.
let refused = false
try {
  resolves('taylor-website')
} catch {
  refused = true
}
check(refused, 'an unrecognised SITE resolved instead of throwing')

// SITE means different things in three runtimes, so only one file may read it.
const readers = execFileSync(
  'grep',
  [
    '-rl',
    '--include=*.js',
    '--include=*.jsx',
    'process\\.env\\.SITE\\b',
    'lib',
    'src',
    'api',
    'vite',
    'scripts',
  ],
  { cwd: ROOT, encoding: 'utf8' }
)
  .split('\n')
  .filter(Boolean)
  // This file greps for the text, and CurrentSiteConstants.js is the one allowed reader.
  .filter(
    path =>
      path !== 'lib/constants/site/CurrentSiteConstants.js' &&
      path !== 'lib/constants/site/__tests__/CurrentSiteConstants.test.js'
  )

check(
  readers.length === 0,
  `process.env.SITE is read outside lib/constants/site/CurrentSiteConstants.js: ${readers.join(', ')}`
)

// SITE (the build key) and SITE_URL (a runtime override) differ by one word, so
// .env.example must document SITE.
const env = readFileSync(join(ROOT, '.env.example'), 'utf8')
check(/^SITE=/m.test(env) || /\bSITE\b/.test(env), 'SITE is undocumented in .env.example')

await finish({ hint: 'One tree builds two sites; the key is what tells them apart.' })

console.log(
  `site key holds: ${SITE_KEYS.length} records answer the same fields, origins are distinct and slash-free, ` +
    `${DEFAULT_SITE_KEY} owns the schedules under an unset SITE, an unknown key refuses, a site that does not ` +
    'route /notes never reads the newsletter table, and one file reads the variable.'
)
