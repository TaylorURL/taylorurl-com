// Every Vercel project from this repo deploys all of api/ and every cron, so only the code's
// own gate keeps the subsidiary site off the studio's endpoints. Run: npm run check:api-gate
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'

import { SITES } from '../../../constants/site/SiteConstants.js'
import { SITE_KEYS } from '../../../constants/site/SiteRegistryConstants.js'
import { expect as check, fail, finish } from '../../../../scripts/harness/checks.js'
import { filesUnder } from '../../../../scripts/harness/files.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
const API = join(ROOT, 'api')

const files = filesUnder(API, /\.js$/)
check(files.length > 0, 'no handlers found under api/')

for (const path of files) {
  const source = readFileSync(path, 'utf8')
  const name = relative(ROOT, path)

  check(source.includes('servedHereOr404'), `${name} does not ask whether this site serves it`)

  // Must be the first statement: a gate after a read, spend or send is too late.
  const entry = source.match(
    /export default (?:async )?function handler\((\w+), (\w+)\) \{\n([^\n]*)\n/
  )
  if (!entry) {
    fail(`${name} has no recognisable handler entry`)
    continue
  }
  check(
    entry[3].includes('servedHereOr404'),
    `${name} asks late: the first line of its handler is "${entry[3].trim()}"`
  )
  check(
    entry[1] !== '_request',
    `${name} declares the request unused, but the gate reads the path from it`
  )
}

// Cron jobs check the site again inside the job, in case an endpoint is allowlisted
// without thought for its cron. Two senders on one warmed domain hurt its reputation.
const SCHEDULED = [
  'lib/services/outreach/OutreachRuntimeService.js',
  'lib/services/new-business/NewBusinessRuntimeService.js',
]

for (const name of SCHEDULED) {
  const source = readFileSync(join(ROOT, name), 'utf8')
  check(source.includes('ownsSchedules'), `${name} runs scheduled work without asking whose it is`)
}

// SchedulerUtility is excluded: api/notify.js uses isScheduler for auth, and gating
// inside it would refuse client deployments.
const scheduler = readFileSync(join(ROOT, 'lib/utils/http/SchedulerUtility.js'), 'utf8')
check(
  !scheduler.includes('ownsSchedules'),
  'lib/utils/http/SchedulerUtility.js gates on the site; api/notify.js authenticates through it and would refuse clients'
)

for (const key of SITE_KEYS) {
  const allowed = SITES[key].apiAllowlist
  if (allowed === null) continue

  check(Array.isArray(allowed), `${key}: apiAllowlist is neither null nor an array`)

  // Each entry has a cost behind it, so changing one should require changing this line.
  for (const endpoint of ['notify', 'stripe-webhook', 'checkout-link']) {
    check(
      !allowed.includes(endpoint),
      `${key} claims "${endpoint}". That endpoint takes money, sends mail as the studio, or is the ` +
        'relay client deployments post through, and exactly one deployment may answer it.'
    )
  }
  for (const endpoint of allowed) {
    check(
      !endpoint.startsWith('outreach/'),
      `${key} claims "${endpoint}"; the outreach pipeline sends from one warmed domain and one site runs it`
    )
    const exists = files.some(path => relative(API, path).replace(/\.js$/, '') === endpoint)
    check(exists, `${key} allows "${endpoint}", which is not a handler under api/`)
  }
}

// Runs the gate for real: a gate that let everything through would pass the static checks.
const { servedHereOr404 } = await import('../GuardUtility.js')
const fakeResponse = () => ({
  status() {
    return this
  },
  json() {
    return this
  },
})
const serves = url => servedHereOr404({ url }, fakeResponse())

// With SITE unset this runs as the studio, whose allowlist is null.
for (const url of ['/api/contact', '/api/notify', '/api/checkout-link', '/api/outreach/send']) {
  check(serves(url), `the studio refused ${url}; its allowlist is null and it serves everything`)
}
check(serves('/api/contact?utm_source=x'), 'a query string changed the answer')
check(serves('/api/contact/'), 'a trailing slash changed the answer')

// The studio skips the refusal path entirely, and the site is read once at import,
// so testing refusals needs a child process.
const asSecondSite = urls =>
  JSON.parse(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        "import { servedHereOr404 } from './lib/utils/http/GuardUtility.js';" +
          'const r = () => ({ status() { return this }, json() { return this } });' +
          `const urls = ${JSON.stringify(urls)};` +
          'console.log(JSON.stringify(urls.filter(u => servedHereOr404({ url: u }, r()))))',
      ],
      { cwd: ROOT, env: { ...process.env, SITE: 'taylorwebsite' }, encoding: 'utf8' }
    ).trim()
  )

const REFUSED_THERE = [
  '/api/notify',
  '/api/checkout-link',
  '/api/stripe-webhook',
  '/api/outreach/send',
  '/api/outreach/source',
  '/api/console-admin',
  '/api/payments-admin',
  // Writes the studio's own prospect rows and calls.
  '/api/calls-admin',
  // Reads preview results with the service role.
  '/api/previews-admin',
  '/api/speed-check',
  '/api/site-audit',
  // Not the collector: the browser talks to the collector directly, while this
  // endpoint serves only console pages.
  '/api/analytics',
]
const leaked = asSecondSite(REFUSED_THERE)
check(
  leaked.length === 0,
  `the subsidiary would answer on ${leaked.join(', ')} — each spends the studio's credentials`
)

// The three endpoints the site does serve, in every URL shape. Refusing these would
// break the enquiry form, the site's only conversion path.
const SERVED_THERE = ['/api/contact', '/api/contact/', '/api/contact?utm_source=x', '/api/version']
const missing = SERVED_THERE.filter(url => !asSecondSite([url]).length)
check(missing.length === 0, `the subsidiary refused ${missing.join(', ')}, which it must serve`)

await finish({ hint: 'Both deployments serve every file in api/; only the code says otherwise.' })

console.log(
  `api gate holds: ${files.length} handlers ask before acting and none asks late, the ` +
    `${SCHEDULED.length} scheduled jobs ask whose schedule it is, and no allowlist claims money, ` +
    'mail or the client relay.'
)
