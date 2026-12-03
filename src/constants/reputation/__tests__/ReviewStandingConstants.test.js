/**
 * Fails the build when a hand-read rating is past its age cap or shows a claim
 * the network never made. Offline. Run: npm run check:review-standings
 */
import { existsSync, readFileSync } from 'node:fs'
import { BBB_SEAL_SRC, bbbAccredited } from '../BBBConstants.js'
import { GOOGLE_PLACE_ID, GOOGLE_PROFILE_URL } from '../GoogleConstants.js'
import { REVIEW_SOURCES, reviewSource } from '../ReviewConstants.js'
import {
  REVIEW_STANDINGS,
  REVIEW_STANDING_MAX_AGE_DAYS,
  committedStanding,
  standingShows,
} from '../ReviewStandingConstants.js'
import { dayIn } from '../../../../lib/utils/time/ZoneUtility.js'
import { fail, finish } from '../../../../scripts/harness/checks.js'

const DAY_MS = 24 * 60 * 60 * 1000

const today = Date.parse(`${dayIn()}T00:00:00Z`)

for (const [key, standing] of Object.entries(REVIEW_STANDINGS)) {
  const source = reviewSource(key)
  if (!source) {
    fail(`${key}: a standing for a network the registry does not hold`)
    continue
  }

  // Trustpilot is read live; a copy here would go stale unnoticed.
  if (key === 'trustpilot') {
    fail('trustpilot: read live, so it has no business being written down here')
  }

  const captured = Date.parse(`${standing.capturedAt}T00:00:00Z`)
  if (!Number.isFinite(captured)) {
    fail(`${key}: capturedAt is ${JSON.stringify(standing.capturedAt)}, which is not a day`)
  } else if (captured > today) {
    fail(`${key}: capturedAt is ${standing.capturedAt}, which has not happened yet`)
  } else if (today - captured > REVIEW_STANDING_MAX_AGE_DAYS * DAY_MS) {
    const days = Math.round((today - captured) / DAY_MS)
    fail(
      `${key}: last read ${days} days ago, past the ${REVIEW_STANDING_MAX_AGE_DAYS}-day cap. ` +
        `Open ${source.reads}, read what it publishes now, and write the day beside it`
    )
  }

  const { rating, reviewCount, seal } = standing
  if (rating !== undefined) {
    if (!Number.isFinite(rating) || rating <= 0 || rating > 5) {
      fail(`${key}: a rating of ${JSON.stringify(rating)}, which is not a score out of five`)
    }
    if (!(reviewCount > 0)) {
      fail(`${key}: a rating of ${rating} with ${reviewCount} reviews behind it`)
    }
  }
  if (reviewCount !== undefined && (!Number.isInteger(reviewCount) || reviewCount < 0)) {
    fail(`${key}: a review count of ${JSON.stringify(reviewCount)}`)
  }
  if (seal !== undefined) {
    if (!(seal.width > 0) || !(seal.height > 0)) {
      fail(`${key}: a seal with no proportions, so nothing can reserve its box`)
    }
    const file = new URL(`../../../../public${seal.src}`, import.meta.url)
    if (!seal.src || !existsSync(file)) {
      fail(`${key}: the seal names ${JSON.stringify(seal.src)}, which is not in public/`)
    }
    if (!standing.verdict) {
      fail(`${key}: a seal with nothing beside it saying in words what it certifies`)
    }
  }
  if (standingShows(standing) && !source.reads) {
    fail(`${key}: a standing worth drawing on a network with nowhere to send a reader`)
  }
}

// The seal and the words must both follow bbbAccredited().
const bbb = REVIEW_STANDINGS.bbb
if (Boolean(bbb?.seal) !== bbbAccredited()) {
  fail(
    bbbAccredited()
      ? 'bbb: accredited, but the standing draws no seal'
      : 'bbb: draws the seal over a business BBB publishes as unaccredited'
  )
}
if (bbb?.seal && bbb.seal.src !== BBB_SEAL_SRC) {
  fail(`bbb: a second copy of the seal path, ${JSON.stringify(bbb.seal.src)}`)
}

/**
 * Both Google identifiers are url-safe base64 protobufs holding the listing's
 * 64-bit number at a fixed offset, so they can be matched offline.
 */
function listingNumber(token, offset) {
  const bytes = Buffer.from(token.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
  return bytes.length >= offset + 8 ? bytes.readBigUInt64LE(offset).toString() : null
}

// A place id for a nearby listing would quote another business's rating.
const linked = listingNumber(GOOGLE_PROFILE_URL.split('/').pop(), 1)
const placed = /^ChIJ/.test(GOOGLE_PLACE_ID) ? listingNumber(GOOGLE_PLACE_ID, 12) : null
if (!linked || linked !== placed) {
  fail(
    `google: the place id names listing ${placed ?? 'nothing'}, ` +
      `but ${GOOGLE_PROFILE_URL} opens listing ${linked ?? 'nothing'}`
  )
}

const showing = REVIEW_SOURCES.filter(source => committedStanding(source.key)).map(
  source => source.key
)
const expected = REVIEW_SOURCES.filter(source => standingShows(REVIEW_STANDINGS[source.key])).map(
  source => source.key
)
if (showing.join(',') !== expected.join(',')) {
  fail(`the rail would draw ${showing.join(', ')} rather than ${expected.join(', ')}`)
}

// A network's colours or mark copied into the badge would drift from the registry.
const badge = readFileSync(
  new URL('../../../components/reviews/ReviewStandingBadge.jsx', import.meta.url),
  'utf8'
)
for (const name of ['reviewSource', 'reviewSourceFill', 'reviewSourceMark']) {
  if (!badge.includes(name)) fail(`the badge no longer reads ${name} from the shared registry`)
}
if (/'(bbb|google|yelp|facebook)'/.test(badge)) {
  fail('the badge names a network of its own rather than drawing whatever it is handed')
}

await finish()

const drawn = REVIEW_SOURCES.map(source => committedStanding(source.key))
  .filter(Boolean)
  .map(standing =>
    `${standing.key} ${standing.verdict ?? standing.rating ?? standing.reviewCount}`.trim()
  )
  .join(', ')
console.log(`Hand-read standings within ${REVIEW_STANDING_MAX_AGE_DAYS} days: ${drawn}`)
