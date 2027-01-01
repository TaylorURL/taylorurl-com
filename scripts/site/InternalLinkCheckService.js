// Fails the build when an internal link on a built page points at nothing this site serves.
// Served means a prerendered page, a real file, or a vercel.json redirect; there are no rewrites.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'

import { SITE } from '../../lib/constants/site/CurrentSiteConstants.js'
import { fail, finish } from '../harness/CheckRunnerService.js'
import { filesUnder } from '../harness/FileReadService.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const DIST = join(ROOT, 'dist')

// href only. A src is an asset reference Vite resolved and fingerprinted, and a
// broken one fails the build rather than reaching here.
const HREF = /href="([^"]+)"/g

/**
 * The link targets on these pages that nothing answers. Everything is passed in so the self-test
 * can run the same code.
 * @param {{route: string, html: string}[]} pages
 * @param {(target: string) => boolean} answers Whether anything serves it.
 * @param {string} origin This site's own, so absolute self-links are read too.
 * @returns {Map<string, Set<string>>} Dead target, and the pages naming it.
 */
function deadLinks(pages, answers, origin) {
  const dead = new Map()

  for (const page of pages) {
    for (const [, raw] of page.html.matchAll(HREF)) {
      let href = raw
      // The site's own absolute links - canonical, og:url, the alternates -
      // are internal links wearing an origin.
      if (href.startsWith(origin)) href = href.slice(origin.length) || '/'
      // Anything else with a scheme, a protocol-relative host, a fragment or a
      // mailto/tel belongs to somebody else.
      if (!href.startsWith('/') || href.startsWith('//')) continue

      const target = href.split('#')[0].split('?')[0].replace(/\/+$/, '') || '/'
      if (answers(target)) continue

      if (!dead.has(target)) dead.set(target, new Set())
      dead.get(target).add(page.route)
    }
  }

  return dead
}

// Proves the check can fail: a page with one good link and one dead link must report only the
// dead one, or a check that passes everything would look like it works.
async function selfTest() {
  const served = new Set(['/', '/contact'])
  const pages = [
    {
      route: '/',
      html:
        '<a href="/contact">a</a><a href="/nowhere">b</a>' +
        '<a href="https://example.com/nowhere">c</a><a href="#top">d</a>' +
        '<a href="mailto:x@y.z">e</a><link rel="canonical" href="https://taylor.website/gone"/>',
    },
  ]
  const found = deadLinks(pages, target => served.has(target), 'https://taylor.website')

  if (!found.has('/nowhere')) fail('self-test: a dead internal link was not reported')
  if (!found.has('/gone'))
    fail("self-test: an absolute link to this site's own missing page was not reported")
  if (found.has('/contact')) fail('self-test: a served link was reported dead')
  if (found.size !== 2) {
    fail(
      `self-test: reported ${found.size} dead targets; a foreign host, a fragment and a mailto are not links this owns`
    )
  }

  await finish()
  console.log(
    'internal links self-test holds: a dead path and a dead self-canonical are both caught, ' +
      'and a served path, another host, a fragment and a mailto are not.'
  )
}

if (process.argv.includes('--self-test')) {
  await selfTest()
  process.exit(0)
}

if (!existsSync(DIST)) {
  fail('dist/ is not there; this reads the built pages. Run the build first.')
  process.exit(1)
}

/** Every built page, and the path a reader reaches it at. */
function builtPages() {
  return filesUnder(DIST, /\.html$/).map(path => {
    const route = `/${relative(DIST, path)
      .replace(/index\.html$/, '')
      .replace(/\.html$/, '')}`
    return {
      route: route.length > 1 ? route.replace(/\/$/, '') : '/',
      html: readFileSync(path, 'utf8'),
    }
  })
}

const built = builtPages()
if (built.length === 0) {
  fail('dist/ holds no pages')
  process.exit(1)
}

const served = new Set(built.map(page => page.route))

// A redirect counts as served. Read from vercel.json, so removing one surfaces the links that
// relied on it.
const { redirects = [] } = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'))
for (const { source } of redirects) {
  if (!source.includes(':') && !source.includes('*')) served.add(source)
}

/** Whether `dist/` holds a file at this path - an image, the manifest, the feed. */
const isFile = href => {
  const path = join(DIST, href.replace(/^\/+/, ''))
  return path.startsWith(DIST) && existsSync(path) && statSync(path).isFile()
}

const dead = deadLinks(built, target => served.has(target) || isFile(target), SITE.origin)

for (const [target, on] of [...dead].sort()) {
  const naming = [...on].sort()
  const shown = naming.slice(0, 6).join(' ')
  const rest = naming.length > 6 ? ` (+${naming.length - 6} more)` : ''
  fail(`${target} goes nowhere ${SITE.key} serves\n  linked from ${shown}${rest}`)
}

await finish({
  hint:
    'Each is a 404 a reader reaches by clicking. Either the page belongs in this ' +
    "site's route table, or the link belongs behind the check that asks whether this " +
    'site serves it - `serves()` in `@utils/navigation/NavigationUtility`.',
})

console.log(
  `internal links hold: every href across ${built.length} built pages on ${SITE.key} ` +
    'reaches a page, a file or a redirect.'
)
