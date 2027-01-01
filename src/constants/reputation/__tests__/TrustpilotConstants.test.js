// Runs /api/trustpilot against every answer a fake Trustpilot can give; it must never answer empty,
// since a hidden badge looks like zero reviews. Run: npm run check:trustpilot
import { readFileSync } from 'node:fs'
import { readingFrom, standing, standingWithin } from '../../../../api/trustpilot.js'
import {
  TRUSTPILOT_BUSINESS_UNIT_ID,
  TRUSTPILOT_DATA_URL,
  TRUSTPILOT_PROFILE_URL,
  TRUSTPILOT_TRUSTBOX_ID,
} from '../TrustpilotConstants.js'
import { STANDING_MAX_AGE_DAYS, TRUSTPILOT_STANDING } from '../TrustpilotStandingConstants.js'
import { fail, finish, is } from '../../../../scripts/harness/CheckRunnerService.js'
import { pageSource } from '../../../../vite/services/plugins/PageScriptPluginService.js'

const DAY_MS = 24 * 60 * 60 * 1000
const NOW = Date.parse(`${TRUSTPILOT_STANDING.capturedAt}T12:00:00Z`)
const AGED_OUT = NOW + (STANDING_MAX_AGE_DAYS + 1) * DAY_MS

/** The payload the TrustBox endpoint serves, with the aggregate overridable. */
function trustbox(numberOfReviews, unit = {}) {
  const businessUnit = {
    stars: 4.5,
    trustScore: 4.3,
    displayName: 'TaylorURL',
    numberOfReviews,
    identifyingName: 'taylorurl.com',
    ...unit,
  }
  return { businessUnit, businessEntity: businessUnit, starsString: 'Excellent' }
}

const SEVEN = { total: 7, oneStar: 0, twoStars: 0, threeStars: 0, fourStars: 0, fiveStars: 7 }
const NONE = { total: 0, oneStar: 0, twoStars: 0, threeStars: 0, fourStars: 0, fiveStars: 0 }

const serves = body => async () => new Response(JSON.stringify(body), { status: 200 })
const answers = code => async () => new Response(null, { status: code })
const sends = text => async () => new Response(text, { status: 200 })
const refuses = message => async () => {
  throw new Error(message)
}
const stalls = () => async () => {
  const error = new Error('the request was aborted')
  error.name = 'TimeoutError'
  throw error
}

// `reason` is the failure the endpoint should name, or null for a real reading.
const CASES = [
  {
    where: 'a live reading',
    fetchImpl: serves(trustbox(SEVEN)),
    status: 200,
    source: 'trustpilot',
    reason: null,
  },
  {
    where: 'a profile with no reviews yet',
    fetchImpl: serves(trustbox(NONE, { trustScore: 0, stars: 0 })),
    status: 200,
    source: 'trustpilot',
    reason: null,
  },
  {
    where: 'the WAF refusing the request',
    fetchImpl: answers(403),
    status: 200,
    source: 'standing',
    reason: 'refused',
  },
  {
    where: 'Trustpilot answering 500',
    fetchImpl: answers(500),
    status: 200,
    source: 'standing',
    reason: 'refused',
  },
  {
    where: 'a request that never lands',
    fetchImpl: refuses('getaddrinfo ENOTFOUND'),
    status: 200,
    source: 'standing',
    reason: 'unreachable',
  },
  {
    where: 'a request that runs out of time',
    fetchImpl: stalls(),
    status: 200,
    source: 'standing',
    reason: 'timed out',
  },
  {
    where: 'a challenge page in place of the payload',
    fetchImpl: sends('<!doctype html><title>Verifying Connection</title>'),
    status: 200,
    source: 'standing',
    reason: 'unreadable',
  },
  {
    where: 'a payload that no longer carries the aggregate',
    fetchImpl: serves({ businessUnit: { displayName: 'TaylorURL' } }),
    status: 200,
    source: 'standing',
    reason: 'unrecognised',
  },
  {
    where: 'a payload of nothing at all',
    fetchImpl: serves({}),
    status: 200,
    source: 'standing',
    reason: 'unrecognised',
  },
]

for (const expected of CASES) {
  const answer = await standing({ fetchImpl: expected.fetchImpl, now: NOW })
  is(expected.where, answer.status, expected.status)
  is(`${expected.where}: source`, answer.body.source, expected.source)
  is(`${expected.where}: failure`, answer.failure?.reason ?? null, expected.reason)

  // The badge reads a 204 or an empty body as zero reviews.
  if (answer.status === 204) fail(`${expected.where}: answered 204`)
  if (Object.keys(answer.body).length === 0) fail(`${expected.where}: answered an empty body`)
  if (!answer.cache) fail(`${expected.where}: named no cache policy`)
  is(`${expected.where}: profile link`, answer.body.profileUrl, TRUSTPILOT_PROFILE_URL)

  if (expected.reason && !answer.failure?.detail) {
    fail(`${expected.where}: named a failure with no detail`)
  }
}

const stale = await standing({ fetchImpl: answers(403), now: AGED_OUT })
is('an aged-out standing', stale.status, 503)
is('an aged-out standing: source', stale.body.source, 'none')
if (!stale.body.error) fail('an aged-out standing: answered 503 without naming the failure')
if (standingWithin(AGED_OUT)) fail('standingWithin: served a standing past its age cap')
if (!standingWithin(NOW)) fail('standingWithin: withheld a standing inside its age cap')

const live = await standing({ fetchImpl: serves(trustbox(SEVEN)), now: NOW })
is('a live reading: rating', live.body.rating, 4.3)
is('a live reading: stars', live.body.stars, 4.5)
is('a live reading: count', live.body.reviewCount, 7)
is('a live reading: label', live.body.label, 'Excellent')

const empty = await standing({ fetchImpl: serves(trustbox(NONE, { trustScore: 0 })), now: NOW })
is('a profile with no reviews: count', empty.body.reviewCount, 0)

const NOT_A_READING = [
  ['a rating above five', trustbox(SEVEN, { trustScore: 7.2 })],
  ['a rating of nothing', trustbox(SEVEN, { trustScore: null })],
  ['a rating that is text', trustbox(SEVEN, { trustScore: 'Excellent' })],
  ['a count that is not whole', trustbox({ total: 2.5 })],
  ['a negative count', trustbox({ total: -1 })],
  ['a count of nothing', trustbox({ total: null })],
  ['an aggregate that is absent', {}],
  ['a payload that is null', null],
  ['a payload that is a string', 'no'],
]
for (const [where, payload] of NOT_A_READING) {
  if (readingFrom(payload) !== null) fail(`readingFrom: took ${where}`)
}

const noStars = readingFrom(trustbox(SEVEN, { stars: undefined }))
is('a reading with no star count', noStars.stars, 4.3)

const held = TRUSTPILOT_STANDING
if (!(held.rating > 0 && held.rating <= 5)) fail(`the committed standing: rating ${held.rating}`)
if (!(held.stars > 0 && held.stars <= 5)) fail(`the committed standing: stars ${held.stars}`)
if (!Number.isInteger(held.reviewCount) || held.reviewCount < 1) {
  fail(`the committed standing: count ${held.reviewCount}`)
}
if (!held.label) fail('the committed standing: no label')
if (!/^\d{4}-\d{2}-\d{2}$/.test(held.capturedAt)) {
  fail(`the committed standing: capturedAt ${held.capturedAt}`)
}

// A wrong business unit or TrustBox id returns a 400 that reads as an outage.
if (!TRUSTPILOT_DATA_URL.startsWith('https://widget.trustpilot.com/trustbox-data/')) {
  fail(`the data URL is not a TrustBox route: ${TRUSTPILOT_DATA_URL}`)
}
for (const id of [TRUSTPILOT_BUSINESS_UNIT_ID, TRUSTPILOT_TRUSTBOX_ID]) {
  if (!/^[0-9a-f]{24}$/.test(id)) fail(`not a Trustpilot id: ${id}`)
  if (!TRUSTPILOT_DATA_URL.includes(id)) fail(`the data URL does not carry ${id}`)
}

// Each URL is matched by its variable name, not its path: a path match would still pass
// with its collector gone.
const handlerSource = readFileSync(
  new URL('../../../../api/trustpilot.js', import.meta.url),
  'utf8'
)
const page = pageSource()
const collector = handlerSource.match(/ERROR_REPORT_URL\s*=\s*'([^']+)'/)?.[1]
const reporter = page.match(/var endpoint\s*=\s*'([^']+)'/)?.[1]
if (!collector) fail('the endpoint names no error collector')
if (!reporter) fail('the browser reporter names no error collector')
if (collector && reporter && collector !== reporter) {
  fail(`the endpoint reports to ${collector}, the browser reporter to ${reporter}`)
}

// Checks shape only, not liveness: this runs offline.
if (collector) {
  let parsed = null
  try {
    parsed = new URL(collector)
  } catch {
    fail(`the error collector is not a URL: ${collector}`)
  }
  if (parsed) {
    if (parsed.protocol !== 'https:') fail(`the error collector is not https: ${collector}`)
    if (!parsed.hostname.includes('.')) fail(`the error collector has no host: ${collector}`)
    if (parsed.pathname.length < 2) fail(`the error collector has no path: ${collector}`)
  }
}

await finish()

console.log(
  `Trustpilot endpoint holds across ${CASES.length} answers, ` +
    `never 204; standing ${held.rating}/5 from ${held.reviewCount} reviews, ` +
    `captured ${held.capturedAt}, good for ${STANDING_MAX_AGE_DAYS} days`
)
