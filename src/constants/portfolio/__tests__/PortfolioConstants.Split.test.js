/**
 * Checks that entries and studies match by slug, and that no static import from
 * src/main.jsx reaches the study text, which would add it to every page.
 * Run: npm run check:portfolio-split
 */
import { readFileSync, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { expect as check, finish } from '../../../../scripts/harness/checks.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')

const { PORTFOLIO_PROJECTS } = await import('../PortfolioConstants.js')
const { PORTFOLIO_STUDIES, portfolioStudyBySlug } = await import('../PortfolioStudyConstants.js')

for (const project of PORTFOLIO_PROJECTS) {
  if (!project.hasStudy) continue
  const study = portfolioStudyBySlug(project.slug)?.study
  check(Boolean(study), `${project.slug} claims a case study that nobody wrote`)
}

const slugs = new Set(PORTFOLIO_PROJECTS.map(project => project.slug))
for (const project of PORTFOLIO_STUDIES) {
  check(
    slugs.has(project.slug),
    `a case study is written for ${project.slug}, which is not a portfolio entry`
  )
}
check(
  PORTFOLIO_STUDIES.length === PORTFOLIO_PROJECTS.filter(project => project.hasStudy).length,
  'the number of studies and the number of entries claiming one disagree'
)

// A field renamed on one side shows up as a blank row, not an error.
const ENTRY_FIELDS = [
  'name',
  'slug',
  'kind',
  'url',
  'displayUrl',
  'tagline',
  'trades',
  'description',
  'pagespeed',
]
const STUDY_FIELDS = [
  'title',
  'description',
  'summary',
  'sector',
  'business',
  'site',
  'build',
  'stack',
]

for (const project of PORTFOLIO_PROJECTS) {
  for (const field of ENTRY_FIELDS) {
    check(project[field] !== undefined, `${project.slug} has no ${field}`)
  }
}
for (const project of PORTFOLIO_STUDIES) {
  for (const field of STUDY_FIELDS) {
    check(project.study[field] !== undefined, `the ${project.slug} study has no ${field}`)
  }
}

// `location` stays on the entry: the layout reads it, so moving it into studies would load the study text everywhere.
check(
  PORTFOLIO_STUDIES.every(project => project.study.location === undefined),
  'a study carries its own location, which the reviews list reads off the entry'
)

const ALIASES = {
  '@components': 'src/components',
  '@reactbits': 'src/components/reactbits',
  '@hooks': 'src/hooks',
  '@views': 'src/views',
  '@constants': 'src/constants',
  '@utils': 'src/utils',
  '@services': 'src/services',
  '@models': 'src/models',
  '@context': 'src/context',
  '@app': 'src',
  '@lib': 'lib',
}

/** Returns the file on disk, or null for a package. */
function resolve(specifier, from) {
  let base
  if (specifier.startsWith('.')) base = path.resolve(path.dirname(from), specifier)
  else {
    const alias = Object.keys(ALIASES).find(a => specifier === a || specifier.startsWith(`${a}/`))
    if (!alias) return null
    base = path.join(ROOT, ALIASES[alias], specifier.slice(alias.length))
  }
  const candidates = [
    base,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, 'index.js'),
    path.join(base, 'index.jsx'),
  ]
  return candidates.find(file => existsSync(file) && statSync(file).isFile()) ?? null
}

// Static imports only: the bundler splits at `import()`, so lazy routes are not in the shared bundle.
const STATIC_IMPORT = /^\s*import\s+(?:[\w*{},\s]+\s+from\s+)?['"]([^'"]+)['"]/gm

const ENTRY = path.join(ROOT, 'src/main.jsx')
const STUDIES = path.join(ROOT, 'src/constants/portfolio/PortfolioStudyConstants.js')

const cameFrom = new Map([[ENTRY, null]])
const queue = [ENTRY]
while (queue.length) {
  const file = queue.shift()
  for (const match of readFileSync(file, 'utf8').matchAll(STATIC_IMPORT)) {
    const next = resolve(match[1], file)
    if (!next || cameFrom.has(next)) continue
    cameFrom.set(next, file)
    queue.push(next)
  }
}

if (cameFrom.has(STUDIES)) {
  const chain = []
  for (let at = STUDIES; at; at = cameFrom.get(at)) chain.unshift(path.relative(ROOT, at))
  check(
    false,
    `the case study prose is back in the bundle every page loads:\n         ${chain.join('\n      -> ')}`
  )
}

await finish()

console.log(
  `portfolio-split: ${PORTFOLIO_PROJECTS.length} entries and ${PORTFOLIO_STUDIES.length} studies agree on every slug ` +
    `and carry every field their views read; the studies module is not among the ${cameFrom.size} modules the browser ` +
    `entry reaches without a dynamic import.`
)
