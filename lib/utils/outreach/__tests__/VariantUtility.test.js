/**
 * Checks the variant registry shape and drives each opener through the real composer.
 * A bad registry never throws at import, so every mistake here would only show after sending.
 */
import { BIO_NAME, BIO_PHONE } from '../../mail/BioUtility.js'
import { PORTFOLIO_PROJECTS } from '../../../../src/constants/portfolio/PortfolioConstants.js'
import { SEGMENTS, segmentOf } from '../SegmentUtility.js'
import {
  VARIANTS,
  VARIANT_STATUSES,
  fits,
  pickVariant,
  stepOf,
  variantById,
} from '../VariantUtility.js'
import { sinceFirst } from '../openers/MeetingOpenerUtility.js'
import { CANDIDATE_COLUMNS } from '../../../services/outreach/sending/QueueService.js'
import { cases, check, finish, ok, same } from '../../../../scripts/harness/checks.js'

const { compose, unsubscribeUrl } = await import('../../../../api/outreach/send.js')

const UNSUB = '11111111-1111-4111-8111-111111111111'
const TRACK = '5f3a1c9e-2b44-4a0d-9f11-8c2b7de6a301'
const SHOT = 'https://shots.example.com/harbourplumbing.png'
const WHERE = 'in Baytown and the surrounding area'

/** What every candidate carries, whichever segment it is in. */
const BASE = {
  id: 'p1',
  name: 'Baytown Plumbing',
  town: 'Baytown',
  trade: 'plumber',
  email: 'owner@example.com',
  unsub_token: UNSUB,
}

/** A business of each shape the registry writes to, as the candidate read hands it over. */
const FITTING = {
  'no-site': {
    ...BASE,
    website: 'https://www.facebook.com/harbourplumbing',
    site_kind: 'social',
    audit_score: null,
  },
  'slow-site': {
    ...BASE,
    website: 'https://harbourplumbing.com',
    site_kind: 'own',
    audit_score: 31,
    accessibility_score: 88,
    best_practices_score: 96,
    seo_score: 78,
  },
  'fair-site': {
    ...BASE,
    website: 'https://harbourplumbing.com',
    site_kind: 'own',
    audit_score: 67,
    accessibility_score: 100,
    best_practices_score: 100,
    seo_score: 84,
  },
  'sound-site': {
    ...BASE,
    website: 'https://harbourplumbing.com',
    site_kind: 'own',
    audit_score: 96,
    accessibility_score: 100,
    best_practices_score: 100,
    seo_score: 100,
  },
  // A site nothing could measure; it gets the same letter, which needs no reading.
  unmeasured: {
    ...BASE,
    website: 'https://harbourplumbing.com',
    site_kind: 'own',
    audit_score: null,
    accessibility_score: null,
    best_practices_score: null,
    seo_score: null,
  },
}

/**
 * Sample column values. Kept outside `suited` so a letter needing a new column fails
 * with "no sample for X" instead of rendering the word undefined.
 */
const SAMPLES = {
  case_name: 'Doe v. Baytown Plumbing, LLC',
  case_number: '1:26-cv-00001',
  case_court: 'District Court, S.D. New York',
  case_filed_on: '2026-09-14',
  case_url: 'https://www.courtlistener.com/docket/1/doe-v-baytown-plumbing/',
  fault: 'certificate-expired',
  fault_says: 'the security certificate expired 27 days ago',
  fault_at: '2026-10-01T00:00:00.000Z',
  fault_checked_at: '2026-10-28T12:00:00.000Z',
}

/**
 * A fixture each letter can be drawn for. Lawsuit columns always go on, since the
 * lawsuit letters read more columns than their `needs` lists.
 */
function suited(entry) {
  const base = entry.source
    ? {
        ...FITTING[entry.segment],
        source: entry.source,
        ...Object.fromEntries(
          entry.needs.map(column => {
            const sample = SAMPLES[column]
            if (sample === undefined) throw new Error(`no sample for ${column}`)
            return [column, sample]
          })
        ),
        ...(entry.family === 'lawsuit'
          ? {
              case_name: SAMPLES.case_name,
              case_number: SAMPLES.case_number,
              case_court: SAMPLES.case_court,
              case_filed_on: SAMPLES.case_filed_on,
            }
          : {}),
      }
    : FITTING[entry.segment]
  return fits(entry, base) ? base : { ...base, seo_score: 60 }
}

/**
 * Entries whose step sends a letter. Phone steps have no opener and are checked by
 * `DeskStepUtility.test.js`.
 */
const LETTERS = VARIANTS.filter(entry => entry.channel === 'email')

/** The entries that reach somebody by something other than a letter. */
const UNWRITTEN = VARIANTS.filter(entry => entry.channel !== 'email')

/** The segments the registry writes for, which is every one there is. */
const SENDING = SEGMENTS

/** What a letter after the first is handed: the letter before it, and the work the message shows. */
const CONTEXT = {
  prior: { subject: 'Baytown Plumbing scores 31 out of 100 on mobile' },
  work: [
    {
      name: 'Riverbend Karting',
      place: 'Baytown, Texas',
      url: 'https://baytowngokarts.com',
      review: { quote: 'Very professional and on time.', name: 'Bryan Venegas' },
    },
  ],
}

/** The columns a candidate arrives with, as the queue names them. */
const COLUMNS = CANDIDATE_COLUMNS.split(',').map(column => column.trim())

const BANDS = ['poor', 'fair', 'good', 'plain']

check('every id is one word in kebab case, and none is used twice', () => {
  const ids = VARIANTS.map(entry => entry.id)
  same(new Set(ids).size, ids.length, 'distinct ids')
  for (const id of ids) ok(/^[a-z][a-z0-9-]*[a-z0-9]$/.test(id), `an id that is not a slug: ${id}`)
})

check('every variant is filed under a segment a row can be in', () => {
  for (const entry of VARIANTS) {
    ok(SEGMENTS.includes(entry.segment), `${entry.id} is filed under ${entry.segment}`)
  }
})

check('every variant carries a name, a status the console knows and a weight', () => {
  for (const entry of VARIANTS) {
    ok(typeof entry.name === 'string' && entry.name.trim(), `${entry.id} has no name`)
    ok(
      typeof entry.about === 'string' && /^[A-Z].*\.$/.test(entry.about.trim()),
      `${entry.id} does not say in a sentence what it opens on`
    )
    ok(VARIANT_STATUSES.includes(entry.status), `${entry.id} is ${entry.status}`)
    ok(Number.isFinite(entry.weight) && entry.weight >= 0, `${entry.id} weighs ${entry.weight}`)
    ok(Array.isArray(entry.needs), `${entry.id} needs is not a list`)
    ok(
      entry.channel === 'email' ? typeof entry.open === 'function' : entry.open === null,
      `${entry.id} cannot be opened`
    )
  }
})

check('every segment has a live letter, the unmeasured among them', () => {
  const live = new Set(
    VARIANTS.filter(entry => entry.status === 'live').map(entry => entry.segment)
  )
  const covered = new Set(VARIANTS.map(entry => entry.segment))
  for (const segment of covered) ok(live.has(segment), `every variant for ${segment} is paused`)
  // The introduction makes no claim about the site, so an unmeasured business still gets it.
  for (const segment of SEGMENTS) ok(covered.has(segment), `no variant is written for ${segment}`)
})

check('nothing a variant needs is missing from what a candidate carries', () => {
  for (const entry of VARIANTS) {
    for (const column of entry.needs) {
      ok(
        COLUMNS.includes(column),
        `${entry.id} needs ${column}, which the candidate read does not carry`
      )
    }
  }
})

check('a step that reaches somebody without words carries none', () => {
  // A phone step has an id, step and chain like any entry, but no opener.
  for (const entry of UNWRITTEN) {
    same(entry.open, null, `${entry.id} carries words`)
    ok(entry.channel, `${entry.id} names no channel`)
    ok(entry.chain, `${entry.id} names no chain`)
  }
  same(LETTERS.length + UNWRITTEN.length, VARIANTS.length, 'the registry, split in two')
})

check('a variant that quotes a score says so', () => {
  const quotes = { audit_score: 'audit_score', seo_score: 'seo_score' }
  for (const entry of LETTERS) {
    const prospect = suited(entry)
    const { figure } = entry.open(prospect, WHERE, SHOT, CONTEXT)
    if (!figure) continue
    for (const column of Object.keys(quotes)) {
      if (figure.value !== String(prospect[column])) continue
      ok(entry.needs.includes(column), `${entry.id} quotes ${column} without needing it`)
    }
  }
})

// Each segment needs at least one live first letter, or its queue skips everyone without a word.
check('every segment that sends has a first letter to open on', () => {
  for (const segment of SENDING) {
    const live = VARIANTS.filter(
      entry => entry.segment === segment && stepOf(entry) === 1 && entry.status === 'live'
    )
    ok(live.length > 0, `${segment} has no live first letter`)
  }
})

// Steps one and two each draw exactly their letter and later steps draw none, or the
// introduction would go to a business twice.
check('steps one and two draw their letters and nothing comes after', () => {
  for (const segment of SENDING) {
    const row = { ...FITTING[segment], variant_id: `${segment}-intro` }
    for (const [step, owed] of [
      [1, `${segment}-intro`],
      [2, `${segment}-intro-meeting`],
    ]) {
      for (const roll of [0, 0.5, 0.99]) {
        same(pickVariant(row, VARIANTS, roll, step)?.id, owed, `${segment} at step ${step}`)
      }
    }
    for (const step of [3, 12, 60]) {
      same(pickVariant(row, VARIANTS, 0, step), null, `${segment} at step ${step}`)
    }
  }
})

check('the second letter asks once, in the introduction chain, and opens on the first', () => {
  for (const segment of SENDING) {
    const entry = variantById(`${segment}-intro-meeting`)
    ok(entry, `no second letter for ${segment}`)
    same(stepOf(entry), 2, `${entry.id} step`)
    same(entry.repeats, false, `${entry.id} repeats`)
    same(entry.status, 'live', `${entry.id} is`)
    same(entry.family, 'introduction', `${entry.id} family`)
    same(entry.plain, true, `${entry.id} is plain`)
    same(entry.unsubscribeLink, false, `${entry.id} shows the unsubscribe line`)
    same(entry.styled, false, `${entry.id} is styled`)

    const message = compose(FITTING[segment], null, TRACK, entry, CONTEXT)
    // Only the words, the signature and the open pixel, with no studio background or type.
    ok(message.html.includes('<body>'), `${entry.id} dresses the body`)
    ok(
      !/background|font-family|font-size|line-height|color:/i.test(message.html),
      `${entry.id} carries styling of its own`
    )
    ok(
      /my (?:email|note) from a couple of weeks ago\./.test(message.text),
      `${entry.id} does not open on the first letter`
    )
    ok(message.text.includes(`/portfolio?`), `${entry.id} does not link the work`)
    ok(message.text.includes(BIO_PHONE), `${entry.id} does not give the number`)
    ok(!/undefined|null/.test(message.text), `${entry.id} reads as a gap`)
  }
})

// The opening line's "how long ago" follows the real first send day, which a reader can check.
check('the second letter says how long ago the first one went', () => {
  const at = new Date('2026-10-01T15:00:00Z')
  const ago = days => new Date(at.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
  same(sinceFirst(ago(14), at), 'a couple of weeks ago', 'two weeks on')
  same(sinceFirst(ago(17), at), 'a couple of weeks ago', 'seventeen days on')
  same(sinceFirst(ago(21), at), 'about three weeks ago', 'three weeks on')
  same(sinceFirst(ago(30), at), 'about a month ago', 'a month on')
  same(sinceFirst(ago(60), at), 'a while back', 'two months on')
  same(sinceFirst(null, at), 'a couple of weeks ago', 'no day to read')

  const entry = variantById('slow-site-intro-meeting')
  const opened = entry.open(FITTING['slow-site'], WHERE, null, {
    ...CONTEXT,
    at,
    prior: { ...CONTEXT.prior, sent_at: ago(30) },
  })
  ok(
    /my (?:email|note) from about a month ago\./.test(opened.paragraphs[0]),
    `the opening line: ${opened.paragraphs[0]}`
  )
})

// The named client must stay on the linked portfolio page.
check('the client the second letter names is on the portfolio it links', () => {
  const opened = variantById('slow-site-intro-meeting').open(FITTING['slow-site'], WHERE, null, {
    ...CONTEXT,
    site: 'https://example.com/portfolio',
  })
  const words = opened.paragraphs.join(' ')
  for (const [name, town] of [['Speedway 146', 'Baytown']]) {
    ok(words.includes(`${name} in ${town}`), `the letter no longer names ${name}`)
    const project = PORTFOLIO_PROJECTS.find(entry => entry.name === name)
    ok(project, `${name} is not on the portfolio`)
    ok(
      String(project.town ?? project.location ?? '').startsWith(town),
      `${name} is not in ${town}: ${project.town ?? project.location}`
    )
  }
})

check('a step is a whole number from one', () => {
  for (const entry of VARIANTS) {
    ok(
      Number.isInteger(stepOf(entry)) && stepOf(entry) >= 1,
      `${entry.id} is at step ${entry.step}`
    )
  }
})

check('a letter with a test on the row says the same thing in words', () => {
  for (const entry of VARIANTS) {
    const tested = typeof entry.when === 'function'
    same(typeof entry.condition === 'string', tested, `${entry.id} condition and test disagree`)
    if (tested) ok(entry.condition.trim(), `${entry.id} has an empty condition`)
  }
})

check('a letter is written for its own segment and no other', () => {
  for (const entry of VARIANTS) {
    for (const segment of SENDING) {
      if (segment === entry.segment) continue
      same(fits(entry, FITTING[segment]), false, `${entry.id} fits a ${segment} business`)
    }
  }
})

check('the registry cannot be changed once loaded', () => {
  ok(Object.isFrozen(VARIANTS), 'the list can be added to')
  for (const entry of VARIANTS) {
    ok(Object.isFrozen(entry), `${entry.id} can be edited`)
    ok(Object.isFrozen(entry.needs), `${entry.id} needs can be added to`)
  }
})

check('a variant is found by its id and an unknown id finds nothing', () => {
  for (const entry of VARIANTS) same(variantById(entry.id), entry, `looking up ${entry.id}`)
  same(variantById('nothing-of-the-kind'), null, 'an unknown id')
  same(variantById(undefined), null, 'no id')
})

check('every chain in the registry runs from step one with no gap in it', () => {
  // Chain steps start at one with no gaps, or a chain stops silently at the gap.
  const families = [...new Set(VARIANTS.map(entry => entry.family))].sort()
  ok(families.includes('introduction'), 'the cold intro is not in the registry')
  ok(families.includes('lawsuit'), 'the lawsuit chain is not in the registry')
  for (const family of families) {
    const steps = [...new Set(VARIANTS.filter(e => e.family === family).map(stepOf))].sort(
      (a, b) => a - b
    )
    same(steps.join(','), steps.map((_, index) => index + 1).join(','), `${family} steps`)
  }
  for (const entry of VARIANTS) same(entry.status, 'live', `${entry.id} status`)
})

check('an id the registry no longer knows is drawn again among what sends', () => {
  const row = { ...FITTING['slow-site'], variant_id: 'slow-site-plain' }
  same(pickVariant(row)?.id, 'slow-site-intro', 'the letter drawn')
})

const words = value => typeof value === 'string' && value.trim().length > 0

for (const entry of LETTERS) {
  check(`${entry.id} opens on the six fields the renderers read`, () => {
    const prospect = suited(entry)
    ok(prospect, `no fitting business for ${entry.segment}`)
    same(segmentOf(prospect), entry.segment, 'the fitting business reads as its own segment')
    ok(fits(entry, prospect), 'the fitting business is not one the letter is written for')
    for (const column of entry.needs) {
      ok(
        prospect[column] !== null && prospect[column] !== undefined,
        `the fitting business lacks ${column}`
      )
    }

    const opened = entry.open(prospect, WHERE, SHOT, CONTEXT)
    ok(words(opened.subject), 'no subject')
    ok(!/undefined|null/.test(opened.subject), `the subject reads: ${opened.subject}`)

    // A plain letter is only paragraphs: each must say something and the subject must look typed.
    if (entry.plain) {
      // `plain` sets rendering and `family` the chain; no letter in the designed family renders bare.
      ok(entry.family !== 'designed', 'a designed letter renders bare')
      ok(
        Array.isArray(opened.paragraphs) &&
          opened.paragraphs.length &&
          opened.paragraphs.every(words),
        'the paragraphs'
      )
      ok(opened.marker === undefined, 'a plain letter carries a marker')
      ok(opened.figure === undefined, 'a plain letter carries a figure')
      same(opened.plain, true, 'a plain letter does not say it is plain')
      ok(!/undefined|null|NaN/.test(opened.paragraphs.join(' ')), 'a paragraph reads as a gap')
      // The letter's own subject, not the threaded one: lowercase, no figure, and short enough
      // for a phone to show it whole.
      const own = entry.open(prospect, WHERE, SHOT, { ...CONTEXT, prior: null }).subject
      // Only proper nouns from the row and the studio name may be capitalised.
      const supplied = [
        prospect.town ?? '',
        prospect.name ?? '',
        prospect.website ?? '',
        BIO_NAME,
        'TaylorURL',
      ].join(' ')
      for (const word of own.split(/[^A-Za-z]+/).filter(Boolean)) {
        if (word === word.toLowerCase()) continue
        ok(supplied.includes(word), `the subject capitalises a word of its own: ${own}`)
      }
      ok(!/\d/.test(own), `the subject quotes a figure: ${own}`)
      ok(own.length <= 40, `the subject is ${own.length} characters: ${own}`)
      return
    }

    ok(
      words(opened.marker) && opened.marker.startsWith('// '),
      `the marker reads: ${opened.marker}`
    )
    ok(Array.isArray(opened.lines) && opened.lines.length && opened.lines.every(words), 'the lines')
    ok(Array.isArray(opened.after) && opened.after.length && opened.after.every(words), 'the after')
    ok(words(opened.close), 'no closing line')

    const { figure } = opened
    // A follow-up may go without a figure; a first letter always carries one.
    if (stepOf(entry) > 1 && figure === null) return
    ok(figure && typeof figure === 'object', 'no figure')
    for (const field of ['label', 'meta', 'value', 'meaning']) {
      ok(words(figure[field]), `the figure has no ${field}`)
    }
    ok(typeof figure.unit === 'string', 'the figure unit is not a string')
    ok(BANDS.includes(figure.band), `the figure band is ${figure.band}`)
    if (figure.site) {
      ok(
        words(figure.site.url) && words(figure.site.name),
        'the site behind the figure is incomplete'
      )
    }
    if (figure.also) ok(Array.isArray(figure.also), 'the supporting readings are not a list')
    // A letter quoting a score links the check, run on the address the score came from.
    if (figure.unit === 'out of 100' && figure.site) {
      ok(figure.note && typeof figure.note === 'object', 'a scored reading carries no check')
      ok(
        figure.note.href.startsWith('https://pagespeed.web.dev/analysis?url=') &&
          figure.note.href.includes(encodeURIComponent(figure.site.url)),
        'the check does not run on the address the score was read from'
      )
      same(figure.note.link, 'pagespeed.web.dev', 'the link text')
    }
  })

  check(`${entry.id} opens the same way twice and leaves the row as it found it`, () => {
    const prospect = suited(entry)
    const before = JSON.stringify(prospect)
    const first = JSON.stringify(entry.open(prospect, WHERE, SHOT, CONTEXT))
    const second = JSON.stringify(entry.open(prospect, WHERE, SHOT, CONTEXT))
    same(second, first, 'two openings of one business')
    same(JSON.stringify(prospect), before, 'the row after opening')
  })

  check(
    `${entry.id} is what the composer writes for its business, with both doors in both halves`,
    () => {
      const prospect = suited(entry)
      const shot = entry.segment === 'no-site' ? null : SHOT
      const message = compose(prospect, shot, TRACK, entry, CONTEXT)

      same(message.subject, entry.open(prospect, WHERE, shot, CONTEXT).subject, 'the subject')
      if (stepOf(entry) > 1) {
        ok(message.subject.startsWith('Re: '), `a follow-up does not thread: ${message.subject}`)
      }

      // Letters registered without the unsubscribe line omit it in both halves; all others carry
      // it. The List-Unsubscribe header is covered by the follow-up check.
      const unsubscribe = unsubscribeUrl(UNSUB)
      if (entry.unsubscribeLink === false) {
        ok(!message.html.includes(unsubscribe), 'the laid-out half has an unsubscribe link')
        ok(!message.text.includes(unsubscribe), 'the plain half has an unsubscribe link')
      } else {
        ok(
          message.html.includes(`href="${unsubscribe}"`),
          'the laid-out half has no unsubscribe link'
        )
        ok(
          message.text.includes(`Unsubscribe: ${unsubscribe}`),
          'the plain half has no unsubscribe link'
        )
      }

      // A plain letter carries only the unsubscribe line, open pixel and signature, so it
      // looks typed. The signature must be the studio's own file.
      if (entry.plain) {
        same(
          (message.html.match(/<img/g) || []).length,
          2,
          'a plain letter carries a picture besides the open square and the signature'
        )
        ok(message.html.includes(`/api/outreach/open?t=${TRACK}`), 'no open square')
        ok(message.html.includes('/images/email/signature.png'), 'a plain letter is unsigned')
        ok(
          message.html.includes(`alt="${BIO_NAME}, TaylorURL"`),
          'the signature says nothing with the pictures turned off'
        )
        ok(!message.html.includes('/start?'), 'a plain letter carries the button')
        ok(!message.text.includes('/start?'), 'the plain half carries the button')
        ok(!message.html.includes('Trustpilot'), 'a plain letter carries the badge')
        ok(!message.text.includes('LIVE WORK'), 'a plain letter carries the cards')
        ok(!message.html.includes('wordmark'), 'a plain letter carries the masthead')
        return
      }

      for (const half of [message.html, message.text]) {
        ok(half.includes('/start?utm_source=outreach'), 'a half has no way in')
        ok(half.includes(`utm_content=${TRACK}`), 'a half does not carry the message token')
      }
    }
  )
}

// Greets with "Hi Danny," when the address gives a name, otherwise "Hi,".
check('a plain letter greets the reader by first name where the address gives one', () => {
  const entry = VARIANTS.find(one => one.plain && one.status === 'live')
  ok(entry, 'no live plain letter to greet with')
  const named = { ...suited(entry), email: 'danny@example.com' }
  const message = compose(named, SHOT, TRACK, entry, CONTEXT)
  for (const [which, body] of [
    ['laid-out', message.html],
    ['plain', message.text],
  ]) {
    ok(body.includes('Hi Danny,'), `the ${which} half does not greet Danny: ${entry.id}`)
  }
  const unnamed = { ...suited(entry), email: 'info@example.com' }
  const plain = compose(unnamed, SHOT, TRACK, entry, CONTEXT)
  ok(plain.text.startsWith('Hi,\n'), 'an unnamed address is greeted with a name')
})

await finish()

console.log(`outreach variants: ${cases.length} checks passed`)
