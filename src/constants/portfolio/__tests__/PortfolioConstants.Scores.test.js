#!/usr/bin/env node
// Checks the site against itself only; whether stored figures match the live sites is
// `npm run audit:portfolio`, which needs a PageSpeed API key.
import { cases, check, finish } from '../../../../scripts/harness/CheckRunnerService.js'
import { read } from '../../../../scripts/harness/FileReadService.js'

const { PORTFOLIO_PROJECTS, CLIENT_PROJECTS, PORTFOLIO_AVERAGES } =
  await import('../PortfolioConstants.js')
const { formatMeasuredDate } = await import('../../../utils/portfolio/PortfolioUtility.js')

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const whole = value => Number.isInteger(value)
const scored = value => whole(value) && value >= 0 && value <= 100

// Midnight tomorrow, so a figure measured today never reads as from the future across time zones.
const TOMORROW = new Date()
TOMORROW.setUTCHours(0, 0, 0, 0)
TOMORROW.setUTCDate(TOMORROW.getUTCDate() + 1)

const STALE_DAYS = 180
const stale = []

for (const project of PORTFOLIO_PROJECTS) {
  const said = project.slug
  const pagespeed = project.pagespeed

  check(`${said} carries a pagespeed block`, pagespeed && typeof pagespeed === 'object')
  if (!pagespeed || typeof pagespeed !== 'object') continue

  check(`${said} mobile is a score out of 100`, scored(pagespeed.mobile))
  check(`${said} desktop is a score out of 100`, scored(pagespeed.desktop))
  check(`${said} states how many runs the figures are the median of`, whole(pagespeed.runs))
  check(`${said} took more than one run, which a median needs`, pagespeed.runs >= 3)

  const measured = String(pagespeed.measured ?? '')
  check(`${said} dates its measurement as YYYY-MM-DD`, ISO_DATE.test(measured))
  if (!ISO_DATE.test(measured)) continue

  // The round trip catches `2026-02-30`, which passes the pattern and lands in March.
  const taken = new Date(`${measured}T00:00:00Z`)
  check(`${said} names a day that exists`, taken.toISOString().slice(0, 10) === measured)
  check(`${said} was measured on a day that has happened`, taken < TOMORROW)

  const age = Math.floor((TOMORROW - taken) / 86_400_000)
  if (age > STALE_DAYS) stale.push(`${said} (${age} days)`)
}

check(
  'every entry states which kind of work it is',
  PORTFOLIO_PROJECTS.every(project => project.kind === 'client' || project.kind === 'product')
)

// Identical figures on two entries can be legitimate, so each is matched to its own url's
// medians; `runs` is not compared, and the record's date may run ahead (never behind).

const PROVENANCE = 'src/constants/portfolio/portfolio-provenance.json'
const provenance = JSON.parse(read(PROVENANCE))

/**
 * @param {Array<object>} projects - Portfolio entries, each with `url`, `slug`
 *   and `pagespeed`.
 * @param {{readings: Record<string, object>}} record - Measurements keyed by the
 *   url they were taken against.
 * @returns {string[]} One complaint per entry that cannot be accounted for.
 */
function unaccounted(projects, record) {
  const complaints = []
  for (const project of projects) {
    const reading = record.readings && record.readings[project.url]
    if (!reading) {
      complaints.push(`${project.slug} has no measurement recorded against ${project.url}`)
      continue
    }
    const figures = project.pagespeed || {}
    if (figures.mobile !== reading.mobile) {
      complaints.push(
        `${project.slug} shows mobile ${figures.mobile} and ${project.url} measured ${reading.mobile}`
      )
    }
    if (figures.desktop !== reading.desktop) {
      complaints.push(
        `${project.slug} shows desktop ${figures.desktop} and ${project.url} measured ${reading.desktop}`
      )
    }
    if (String(figures.measured) > String(reading.measured)) {
      complaints.push(
        `${project.slug} is dated ${figures.measured} and the last measurement of ${project.url} is ${reading.measured}`
      )
    }
  }
  return complaints
}

const orphaned = Object.keys(provenance.readings || {}).filter(
  url => !PORTFOLIO_PROJECTS.some(project => project.url === url)
)

check(
  'every entry has a measurement recorded against its own url',
  PORTFOLIO_PROJECTS.every(project => Boolean((provenance.readings || {})[project.url]))
)
const unaccountedFor = unaccounted(PORTFOLIO_PROJECTS, provenance)
check(
  `every stored figure is one measured against that entry's own url${
    unaccountedFor.length ? ` — ${unaccountedFor.join('; ')}` : ''
  }`,
  unaccountedFor.length === 0
)
check(
  `the record holds no url the portfolio has dropped${
    orphaned.length ? ` — ${orphaned.join(', ')}` : ''
  }`,
  orphaned.length === 0
)
check('the record says which run wrote it', ISO_DATE.test(String(provenance.measured ?? '')))

// Well-formed figures where one entry quotes the other's measurement; this must fail.
const SWAPPED = [
  {
    slug: 'faded-barber-shop',
    url: 'https://faded-barbershop.com',
    pagespeed: { mobile: 97, desktop: 100, runs: 3, measured: '2026-09-26' },
  },
  {
    slug: 'setx-football',
    url: 'https://www.setxfootball.org',
    pagespeed: { mobile: 97, desktop: 100, runs: 3, measured: '2026-09-26' },
  },
]
const FIXTURE = {
  measured: '2026-09-26',
  readings: {
    'https://faded-barbershop.com': { mobile: 99, desktop: 100, measured: '2026-09-26' },
    'https://www.setxfootball.org': { mobile: 97, desktop: 100, measured: '2026-09-26' },
  },
}
const caught = unaccounted(SWAPPED, FIXTURE)
check(
  "a figure quoting another row's measurement is refused even where both rows are well-formed",
  caught.length === 1 && caught[0].includes('faded-barber-shop') && caught[0].includes('mobile 97')
)
check(
  'the row that was not mis-written is left alone',
  !caught.some(complaint => complaint.includes('setx-football'))
)
check(
  'a figure dated later than any measurement of its own url is refused',
  unaccounted(
    [
      {
        slug: 'ahead',
        url: 'https://example.com',
        pagespeed: { mobile: 99, desktop: 100, measured: '2026-09-27' },
      },
    ],
    {
      measured: '2026-09-26',
      readings: {
        'https://example.com': { mobile: 99, desktop: 100, measured: '2026-09-26' },
      },
    }
  ).length === 1
)
check(
  'an entry with no measurement against its url is refused rather than skipped',
  unaccounted(
    [
      {
        slug: 'unmeasured',
        url: 'https://nowhere.example',
        pagespeed: { mobile: 99, desktop: 100, measured: '2026-09-26' },
      },
    ],
    { measured: '2026-09-26', readings: {} }
  ).length === 1
)
check(
  'two entries that genuinely measured the same are not refused for agreeing',
  unaccounted(
    [
      {
        slug: 'one',
        url: 'https://one.example',
        pagespeed: { mobile: 97, desktop: 100, measured: '2026-09-26' },
      },
      {
        slug: 'two',
        url: 'https://two.example',
        pagespeed: { mobile: 97, desktop: 100, measured: '2026-09-26' },
      },
    ],
    {
      measured: '2026-09-26',
      readings: {
        'https://one.example': { mobile: 97, desktop: 100, measured: '2026-09-26' },
        'https://two.example': { mobile: 97, desktop: 100, measured: '2026-09-26' },
      },
    }
  ).length === 0
)

const mean = strategy =>
  Math.round(
    CLIENT_PROJECTS.reduce((sum, project) => sum + project.pagespeed[strategy], 0) /
      CLIENT_PROJECTS.length
  )

check('there is client work to average over', CLIENT_PROJECTS.length > 0)
check(
  'the client sites are the entries built for someone else',
  CLIENT_PROJECTS.length === PORTFOLIO_PROJECTS.filter(p => p.kind === 'client').length
)
check(
  'the mobile average is the one the client sites make',
  PORTFOLIO_AVERAGES.mobile === mean('mobile')
)
check(
  'the desktop average is the one the client sites make',
  PORTFOLIO_AVERAGES.desktop === mean('desktop')
)

// The pages quoting the average all say "the client sites".
check(
  'a studio product is left out of the client average',
  !CLIENT_PROJECTS.some(project => project.kind === 'product')
)

check('a stored date renders as prose', formatMeasuredDate('2026-08-27') === 'August 27, 2026')

// `reads` is a figure taken off an entry, `derives` an export the page must not recompute.
const SURFACES = [
  {
    file: 'src/views/portfolio/PortfolioView.jsx',
    what: 'the portfolio index row',
    reads: ['pagespeed.mobile', 'pagespeed.desktop', 'pagespeed.runs', 'pagespeed.measured'],
    derives: [],
  },
  {
    file: 'src/views/portfolio/CaseStudyView.jsx',
    what: 'the case study',
    reads: ['pagespeed.mobile', 'pagespeed.desktop', 'pagespeed.runs', 'pagespeed.measured'],
    derives: [],
  },
  {
    file: 'src/constants/home/BoardConstants.js',
    what: "the home page's speed line",
    reads: ['pagespeed.mobile'],
    derives: ['CLIENT_PROJECTS'],
  },
  {
    file: 'src/constants/pages/AboutConstants.js',
    what: "the about page's figures",
    reads: [],
    derives: ['PORTFOLIO_AVERAGES'],
  },
  {
    file: 'src/views/companies/FAQView.jsx',
    what: 'the FAQ answer on platforms',
    reads: [],
    derives: ['PORTFOLIO_AVERAGES'],
  },
]

const SPELLED_AVERAGE = /averages?\s+\d+\s+on\s+(mobile|desktop)/i

// The lookbehind window covers only the formatter call's argument, so a comparison still matches.
const RAW_DATE = /(?<!formatMeasuredDate\((?:[\w.]{0,40}))pagespeed\.measured/

for (const surface of SURFACES) {
  const source = read(surface.file)

  for (const field of surface.reads) {
    check(`${surface.what} draws ${field}`, source.includes(field))
  }
  for (const name of surface.derives) {
    check(`${surface.what} reads ${name} rather than its own arithmetic`, source.includes(name))
  }

  check(`${surface.what} does not spell an average out`, !SPELLED_AVERAGE.test(source))

  for (const line of source.split('\n')) {
    if (!line.includes('pagespeed.measured')) continue
    if (line.trimStart().startsWith('*') || line.trimStart().startsWith('//')) continue
    check(
      `${surface.what} renders its measurement date through formatMeasuredDate`,
      !RAW_DATE.test(line)
    )
  }
}

// The client count is never published, and printing a list's length prints it.
const CLIENT_COUNT = /\b(?:CLIENT_PROJECTS|LOCAL_PORTFOLIO|PORTFOLIO_PROJECTS)\.length\b/
for (const file of [
  'src/views/portfolio/PortfolioView.jsx',
  'src/constants/pages/AboutConstants.js',
  'src/views/areas/AreasView.jsx',
  'src/views/home/HomeView.jsx',
  'src/views/home/parts/PriceBoard.jsx',
  'src/constants/home/BoardConstants.js',
]) {
  check(`${file} prints no count of clients`, !CLIENT_COUNT.test(read(file)))
}

// Search results quote this description, which promises each row shows a score.
{
  const source = read('src/views/portfolio/PortfolioView.jsx')
  const promises = /description="[^"]*PageSpeed score[^"]*"/.test(source)
  check(
    'the portfolio index shows the score its own description promises',
    !promises || (source.includes('pagespeed.mobile') && source.includes('pagespeed.desktop'))
  )
}

await finish({ hint: 'the figures live in src/constants/portfolio/PortfolioConstants.js' })

if (stale.length) {
  console.warn(
    `portfolio-scores: measured over ${STALE_DAYS} days ago, re-run PageSpeed for ${stale.join(', ')}`
  )
}

console.log(
  `portfolio-scores: ${cases.length} checks hold across ${PORTFOLIO_PROJECTS.length} entries — ` +
    `every stored figure is a score measured against that entry's own url, the client sites ` +
    `average ${PORTFOLIO_AVERAGES.mobile} mobile and ${PORTFOLIO_AVERAGES.desktop} desktop, and ` +
    `all ${SURFACES.length} surfaces that quote a score read it from the data`
)
