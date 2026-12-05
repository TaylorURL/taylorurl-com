/**
 * Proves the retired onboarding kit is gone from every place it was wired
 * into, and that its five addresses still answer.
 *
 * A route is registered in four files and taken out of four files, and every
 * one of them fails on its own terms. A view left in the lazy map is a chunk
 * built and shipped for a page nothing routes to. A path left in the prerender
 * list builds a static page for a view that no longer exists. A line left in
 * robots asks crawlers to avoid a section that is not there. And a route
 * removed with no redirect behind it turns every link ever sent to a client
 * into a 404, which is the one of the four a person actually meets.
 *
 * The kit was five documents handed to somebody who had already signed. What
 * answers that now is the tracker in the console, so that is where the five
 * addresses go.
 */

import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const read = path => readFileSync(join(ROOT, path), 'utf8')

const cases = []
function check(name, run) {
  cases.push([name, run])
}

function same(got, want, what) {
  if (got !== want)
    throw new Error(`${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`)
}

function report(faults) {
  if (faults.length) throw new Error(faults.join('\n      '))
}

/** The five addresses the kit was published at. */
const RETIRED = [
  '/onboarding',
  '/onboarding/intake-questionnaire',
  '/onboarding/process-and-timeline',
  '/onboarding/client-portal',
  '/onboarding/communication-and-support',
]

/** Where a client with one of those links belongs now. */
const ANSWERS = '/console/project'

/** The files the kit was built out of. */
const RETIRED_FILES = [
  'src/app/views/OnboardingWelcome.jsx',
  'src/app/views/OnboardingIntake.jsx',
  'src/app/views/OnboardingProcess.jsx',
  'src/app/views/OnboardingPortal.jsx',
  'src/app/views/OnboardingSupport.jsx',
  'src/app/components/OnboardingDoc.jsx',
  'src/app/constants/onboarding.js',
]

check('none of the retired views is still in the tree', () => {
  const faults = RETIRED_FILES.filter(path => existsSync(join(ROOT, path))).map(
    path => `${path} is still here`
  )
  report(faults)
})

check('nothing routes to them, builds them, or asks a crawler to skip them', () => {
  const faults = []
  const places = [
    ['src/app/constants/routes.js', 'routes them'],
    ['src/app/views.js', 'imports them'],
    ['vite/site-routes.js', 'prerenders them'],
    ['public/robots.txt', 'names them to crawlers'],
  ]
  for (const [path, what] of places) {
    if (/onboarding/i.test(read(path))) faults.push(`${path} still ${what}`)
  }
  report(faults)
})

check('every retired address is redirected rather than left to 404', () => {
  const { redirects } = JSON.parse(read('vercel.json'))
  const held = new Map(redirects.map(row => [row.source, row]))
  const faults = []
  for (const source of RETIRED) {
    const row = held.get(source)
    if (!row) {
      faults.push(`${source} has no redirect and would answer 404`)
      continue
    }
    if (row.destination !== ANSWERS) {
      faults.push(`${source} points at ${row.destination} rather than ${ANSWERS}`)
    }
    if (row.permanent !== true) faults.push(`${source} is redirected only temporarily`)
  }
  report(faults)
})

check('the address they are sent to is a section that exists', () => {
  same(
    read('vite/site-routes.js').includes(`'${ANSWERS}'`),
    true,
    'the tracker is a prerendered console path'
  )
  same(
    read('src/app/views/console/lib/sections.js').includes("id: 'project'"),
    true,
    'the tracker is a registered section'
  )
})

let failed = 0
for (const [name, run] of cases) {
  try {
    run()
    console.log(`  ok  ${name}`)
  } catch (error) {
    failed += 1
    console.error(`  no  ${name}\n      ${error.message}`)
  }
}

console.log(`\n${cases.length - failed}/${cases.length} passed`)
if (failed) process.exit(1)
