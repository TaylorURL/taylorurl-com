/**
 * Checks every row shape reads as exactly one segment, matching the two readings it
 * comes from. A business with no site of its own stays no-site whatever its score.
 */
import { SEGMENTS, segmentOf } from '../SegmentUtility.js'
import {
  hasNoSiteOfItsOwn,
  opportunityBand,
} from '../../../../src/utils/outreach/OutreachOpportunityUtility.js'
import { cases, check, finish, ok, same } from '../../../../scripts/harness/checks.js'

/** A row the way the table and the send queue both carry one. */
const row = over => ({
  id: 'p1',
  name: 'Baytown Plumbing',
  website: 'https://baytownplumbing.com',
  site_kind: 'own',
  audit_score: null,
  ...over,
})

check('the segments are five distinct words, named once', () => {
  same(SEGMENTS.length, 5, 'segments')
  same(new Set(SEGMENTS).size, SEGMENTS.length, 'distinct segments')
  ok(Object.isFrozen(SEGMENTS), 'the list can be added to at runtime')
  for (const segment of SEGMENTS) {
    ok(typeof segment === 'string' && segment.length, `a segment that is not a word: ${segment}`)
  }
})

for (const [score, want] of [
  [0, 'slow-site'],
  [1, 'slow-site'],
  [49, 'slow-site'],
  [50, 'fair-site'],
  [70, 'fair-site'],
  [89, 'fair-site'],
  [90, 'sound-site'],
  [100, 'sound-site'],
]) {
  check(`a site scoring ${score} is ${want}`, () => {
    same(segmentOf(row({ audit_score: score })), want, `the segment at ${score}`)
  })
}

check('a score arriving as text is read as the number it holds', () => {
  same(segmentOf(row({ audit_score: '45' })), 'slow-site', 'the segment')
  same(segmentOf(row({ audit_score: '92' })), 'sound-site', 'the segment')
})

check('a score off the scale is held to the scale', () => {
  same(segmentOf(row({ audit_score: -5 })), 'slow-site', 'a score under zero')
  same(segmentOf(row({ audit_score: 150 })), 'sound-site', 'a score over a hundred')
})

check('a site nothing has measured is unmeasured', () => {
  same(segmentOf(row({ audit_score: null })), 'unmeasured', 'null')
  same(segmentOf(row({ audit_score: undefined })), 'unmeasured', 'undefined')
  same(segmentOf(row({ audit_score: '' })), 'unmeasured', 'empty')
  same(segmentOf(row({ audit_score: 'no reading' })), 'unmeasured', 'text')
})

check('a listing with no website at all is no-site rather than unmeasured', () => {
  // No site found under any name is the strongest lead, so it must not read as unmeasured.
  same(segmentOf(row({ website: null, site_kind: 'none' })), 'no-site', 'nothing listed')
  same(
    segmentOf(row({ website: null, site_kind: 'none', audit_score: 88 })),
    'no-site',
    'a figure left on the row from a site it used to have'
  )
})

check('a row nobody has read yet is not filed as a business with no site', () => {
  // An empty kind means not yet read; treating it as a finding would push unread rows to the front.
  same(segmentOf(row({ website: null, site_kind: null })), 'unmeasured', 'no kind, no site')
  same(segmentOf(row({ website: null, site_kind: undefined })), 'unmeasured', 'an absent kind')
})

check('a row nothing is known about is unmeasured rather than an error', () => {
  same(segmentOf({}), 'unmeasured', 'an empty row')
  same(segmentOf(null), 'unmeasured', 'no row')
  same(segmentOf(undefined), 'unmeasured', 'an absent row')
})

for (const score of [null, 0, 30, 49, 50, 89, 90, 100, '15']) {
  check(`a platform profile scoring ${score} is still no-site`, () => {
    const prospect = row({
      website: 'https://www.facebook.com/baytownplumbing',
      site_kind: 'social',
      audit_score: score,
    })
    same(segmentOf(prospect), 'no-site', 'the segment')
  })
}

check('a row written before site_kind existed is read by the host it listed', () => {
  same(
    segmentOf(
      row({ site_kind: null, website: 'https://m.facebook.com/somebody', audit_score: 20 })
    ),
    'no-site',
    'a platform host'
  )
  same(
    segmentOf(row({ site_kind: null, website: 'https://baytownplumbing.com', audit_score: 20 })),
    'slow-site',
    'a host of its own'
  )
})

check('site_kind answers ahead of the host where both are present', () => {
  // The enrichment job's reading in the column outranks re-reading the address here.
  same(
    segmentOf(row({ site_kind: 'own', website: 'https://www.facebook.com/x', audit_score: 20 })),
    'slow-site',
    'own, at a platform host'
  )
  same(
    segmentOf(
      row({ site_kind: 'social', website: 'https://baytownplumbing.com', audit_score: 20 })
    ),
    'no-site',
    'social, at its own host'
  )
})

/** The segment the two readings say a row is in, worked out the long way. */
const BY_BAND = { strong: 'slow-site', fair: 'fair-site', weak: 'sound-site', none: 'unmeasured' }
const expected = prospect =>
  hasNoSiteOfItsOwn(prospect) ? 'no-site' : BY_BAND[opportunityBand(prospect)]

check('every shape of row reads as exactly one of the five, and as the two readings agree', () => {
  const kinds = [undefined, null, 'own', 'social', 'none']
  const sites = [
    undefined,
    null,
    '',
    'https://baytownplumbing.com',
    'baytownplumbing.com/contact',
    'https://www.facebook.com/baytownplumbing',
    'https://linktr.ee/somebody',
    'not a website',
  ]
  const scores = [undefined, null, '', 0, 1, 49, 50, 89, 90, 100, -1, 101, '45', 'x', NaN]

  const reached = new Set()
  let shapes = 0
  for (const site_kind of kinds) {
    for (const website of sites) {
      for (const audit_score of scores) {
        const prospect = { site_kind, website, audit_score }
        const got = segmentOf(prospect)
        shapes += 1
        ok(SEGMENTS.includes(got), `${JSON.stringify(prospect)} read as ${got}`)
        same(got, expected(prospect), `the segment of ${JSON.stringify(prospect)}`)
        reached.add(got)
      }
    }
  }

  ok(shapes > 500, `only ${shapes} shapes were walked`)
  for (const segment of SEGMENTS) {
    ok(reached.has(segment), `no shape of row reads as ${segment}`)
  }
})

await finish()

console.log(`outreach segments: ${cases.length} checks passed`)
