/**
 * Every link one site draws to the other points at a page that site publishes,
 * and both records agree on each other's origin. check-internal-links.js skips
 * links with a scheme, so nothing else checks these. Needs no build or network.
 *
 *   npm run check:cross-links
 *   node lib/constants/site/__tests__/CrossLinkConstants.test.js --self-test
 */
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CROSS_LINKS } from '../CrossLinkConstants.js'
import { SITES } from '../SiteConstants.js'
import { SITE_KEYS } from '../SiteRegistryConstants.js'
import { STATIC_ROUTES as TAYLORWEBSITE_ROUTES } from '../TaylorwebsiteRouteConstants.js'
import { expect as check, fail, finish } from '../../../../scripts/harness/checks.js'

/**
 * The paths a site publishes. The studio's routes are read in a child process
 * because SiteRouteConstants.js imports Vite aliases that bare node cannot resolve.
 */
const PROBE = `
import { allowExtensionlessImports } from './scripts/harness/extensionless-imports.js'
allowExtensionlessImports()
const { PRERENDER_ROUTES } = await import('./vite/constants/routes/SiteRouteConstants.js')
console.log(JSON.stringify(PRERENDER_ROUTES))
`

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')

const published = key => {
  if (key === 'taylorwebsite') return new Set(TAYLORWEBSITE_ROUTES.map(route => route.path))
  return new Set(
    JSON.parse(
      execFileSync(process.execPath, ['--input-type=module', '-e', PROBE], {
        cwd: ROOT,
        env: { ...process.env, SITE: key },
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim()
    )
  )
}

// "The sibling" only makes sense with exactly two sites.
check(
  SITE_KEYS.length === 2,
  `the sibling origin describes a pair, and there are now ${SITE_KEYS.length} sites ` +
    `(${SITE_KEYS.join(', ')}) — siblingOrigin cannot name one of several`
)

if (SITE_KEYS.length === 2) {
  for (const key of SITE_KEYS) {
    const record = SITES[key]
    const other = SITES[SITE_KEYS.find(name => name !== key)]

    check(
      record.siblingOrigin === other.origin,
      `${key}: siblingOrigin is "${record.siblingOrigin}" but ${other.key} serves "${other.origin}" ` +
        '— every cross-site link on this site would be built on the wrong host'
    )
  }
}

/**
 * Every problem with one row. A function so the self test can feed it broken rows.
 * `serves` is null when the route table could not be read; the path check is skipped.
 */
function rowProblems(entry, serves, siteKeys = SITE_KEYS) {
  const found = []
  const where = entry.key || entry.path

  if (!siteKeys.includes(entry.site)) {
    found.push(`${where}: names site "${entry.site}", which is not one of ${siteKeys.join(', ')}`)
  }
  if (typeof entry.path !== 'string' || !entry.path.startsWith('/')) {
    found.push(
      `${where}: path "${entry.path}" is not rooted — the origin is filled in at the point of ` +
        'use, so a path carrying its own host would produce a doubled one'
    )
  } else if (entry.path.includes('://')) {
    found.push(
      `${where}: path "${entry.path}" carries an origin, which the site record already supplies`
    )
  } else if (serves && !serves.has(entry.path)) {
    found.push(
      `${where}: ${entry.site} does not publish ${entry.path}, so this row is a link to a host ` +
        '404 in the chrome of every page on the other site — and no other check looks at it'
    )
  }
  if (typeof entry.label !== 'string' || entry.label.length === 0) {
    found.push(`${where}: carries no label, so the row would draw as an empty link`)
  }
  return found
}

check(
  CROSS_LINKS.length > 0,
  'lib/constants/site/CrossLinkConstants.js names no cross-site rows at all'
)

const seen = new Set()
const routes = new Map()

for (const entry of CROSS_LINKS) {
  check(!seen.has(entry.key), `two cross links share the key "${entry.key}"`)
  seen.add(entry.key)

  if (SITE_KEYS.includes(entry.site) && !routes.has(entry.site)) {
    try {
      routes.set(entry.site, published(entry.site))
    } catch (cause) {
      fail(`could not read the routes ${entry.site} publishes (${cause.message.split('\n')[0]})`)
      routes.set(entry.site, null)
    }
  }

  for (const problem of rowProblems(entry, routes.get(entry.site) ?? null)) fail(problem)
}

// Feeds the real function each fault it exists to catch.
if (process.argv.includes('--self-test')) {
  const serves = new Set(['/', '/about'])
  const good = { key: 'ok', site: SITE_KEYS[0], path: '/about', label: 'About' }

  const expect = (entry, serving, wanted) => {
    const found = rowProblems(entry, serving)
    if ((found.length === 0) !== (wanted === 0)) {
      fail(
        `self test: ${entry.key}: expected ${wanted ? 'a problem' : 'none'}, got ${found.length}`
      )
    }
  }

  expect(good, serves, 0)
  expect({ ...good, key: 'unpublished', path: '/services/nothing-here' }, serves, 1)
  expect({ ...good, key: 'unrooted', path: 'about' }, serves, 1)
  expect({ ...good, key: 'absolute', path: 'https://elsewhere.example/about' }, serves, 1)
  expect({ ...good, key: 'unlabelled', label: '' }, serves, 1)

  // A published path must pass, or every honest row would fail.
  expect({ ...good, key: 'root', path: '/' }, serves, 0)

  await finish()
  console.log(
    'self test: an unpublished path, an unrooted one, one carrying its own origin and an ' +
      'unlabelled row are all caught, and two good rows are not.'
  )
}

await finish({ hint: 'A cross-site link is the one link in the tree that no other check reads.' })

console.log(
  'cross links hold: %d row(s) across %d sites, each resolving to a page the naming site ' +
    'publishes, and both records agree about the other.',
  CROSS_LINKS.length,
  SITE_KEYS.length
)
