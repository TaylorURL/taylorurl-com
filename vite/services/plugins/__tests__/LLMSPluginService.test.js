/**
 * Checks that llms.txt lists every published route exactly once and no unpublished one (robots.txt disallows those).
 *   npm run check:llms
 */
import { llmsText } from '../LLMSPluginService.js'
import {
  AREA_ROUTES,
  BLOG_ROUTES,
  BLOG_SERIES_ROUTES,
  CASE_STUDY_ROUTES,
  INDUSTRY_ROUTES,
  PRERENDER_ROUTES,
  SITEMAP_ROUTES,
  SITE_URL,
  TOOL_ROUTES,
} from '../../../constants/routes/SiteRouteConstants.js'
import { expect as check, fail, finish } from '../../../../scripts/harness/CheckRunnerService.js'

const ROUTES = SITEMAP_ROUTES

// Builder errors stop a build; reported here as normal failures instead of stack traces.
let FILE
try {
  FILE = llmsText(ROUTES)
} catch (cause) {
  fail(cause.message)
  process.exit(1)
}

const EMOJI = /\p{Extended_Pictographic}/u

/** Every page the file links, in the order it lists them. */
const linked = [...FILE.matchAll(/^- \[([^\]]+)]\(([^)]+)\)(?::\s*(.+))?$/gm)].map(match => ({
  name: match[1],
  url: match[2],
  summary: match[3] ?? null,
}))

const under = prefix => linked.filter(entry => entry.url.startsWith(`${SITE_URL}${prefix}`))

// A page listed twice means two route families claim the same address.
{
  const counts = new Map()
  for (const entry of linked) counts.set(entry.url, (counts.get(entry.url) ?? 0) + 1)

  for (const route of ROUTES) {
    const seen = counts.get(`${SITE_URL}${route.path}`) ?? 0
    if (seen === 0) fail(`${route.path} is routed and published, and llms.txt does not list it`)
    if (seen > 1) fail(`${route.path} is listed ${seen} times`)
  }

  const routed = new Set(ROUTES.map(route => `${SITE_URL}${route.path}`))
  for (const url of counts.keys()) {
    if (!routed.has(url)) fail(`${url} is listed and the router does not serve it`)
  }
}

// Prerendered but kept out of the sitemap; listing one publishes what robots.txt disallows.
{
  const published = new Set(SITEMAP_ROUTES.map(route => route.path))
  const withheld = PRERENDER_ROUTES.filter(path => !published.has(path))
  check(withheld.length > 0, 'no route is prerendered without being published; the check is blind')
  for (const path of withheld) {
    check(!FILE.includes(`(${SITE_URL}${path})`), `${path} is unpublished and llms.txt lists it`)
  }
}

// The expected count comes from the data so it cannot go stale.
{
  const families = [
    ['industries', INDUSTRY_ROUTES, under('/industries/')],
    ['service areas', AREA_ROUTES, under('/areas/')],
    ['free tools', TOOL_ROUTES, under('/tools/')],
    ['case studies', CASE_STUDY_ROUTES, under('/portfolio/')],
    ['article series', BLOG_SERIES_ROUTES, under('/blog/series/')],
    [
      'articles',
      BLOG_ROUTES,
      under('/blog/').filter(entry => !entry.url.startsWith(`${SITE_URL}/blog/series/`)),
    ],
  ]
  for (const [family, routes, listed] of families) {
    check(
      listed.length === routes.length,
      `${family}: ${listed.length} listed, ${routes.length} routed`
    )
  }
}

for (const route of INDUSTRY_ROUTES) {
  const slug = route.path.slice('/industries/'.length)
  const folded = route.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  check(folded === slug, `/industries/${slug} is named "${route.name}", which folds to "${folded}"`)
}

for (const entry of linked) {
  check(Boolean(entry.name.trim()), `${entry.url} is listed under an empty name`)
  check(Boolean(entry.summary?.trim()), `${entry.url} is listed with nothing said about it`)
  check(entry.url.startsWith(`${SITE_URL}/`), `${entry.url} is not an address on this site`)
}

{
  const headings = [...FILE.matchAll(/^## (.+)$/gm)].map(match => match[1])
  check(headings.length > 0, 'the file carries no sections')
  for (const heading of headings) {
    const section = FILE.slice(FILE.indexOf(`## ${heading}`))
    const [, intro] = section.split('\n\n')
    check(
      Boolean(intro?.trim()) && !intro.startsWith('- '),
      `${heading}: says nothing about itself`
    )
    check(section.includes('\n- ['), `${heading}: carries no pages`)
  }
  check(FILE.startsWith('# '), 'the file does not open with the site name')
  check(FILE.includes('\n> '), 'the file carries no summary line')
}

check(!EMOJI.test(FILE), 'the file carries an emoji')
check(FILE.endsWith('\n'), 'the file does not end in a newline')

// The build must throw on each way a page can drop out silently.
{
  const refuses = (routes, what) => {
    try {
      llmsText(routes)
      fail(`a route ${what} reached llms.txt rather than stopping the build`)
    } catch {
      // Throwing is the pass.
    }
  }
  const first = SITEMAP_ROUTES[0]
  refuses([...ROUTES, { ...first, path: '/somewhere-new', group: 'unclaimed' }], 'with no section')
  refuses([...ROUTES, { ...first, path: '/somewhere-new', name: '' }], 'with no name')
  refuses([...ROUTES, first], 'listed twice')
}

await finish()

const sections = [...FILE.matchAll(/^## (.+)$/gm)].length
console.log(
  `llms.txt covers the router: ${linked.length} pages in ${sections} sections, ` +
    `${Math.round(FILE.length / 1024)}KB`
)
