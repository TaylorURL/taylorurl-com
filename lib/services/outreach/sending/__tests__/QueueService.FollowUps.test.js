// Run: npm run check:outreach-follow-ups

import { SEGMENTS, segmentOf } from '../../../../utils/outreach/SegmentUtility.js'
import { FOLLOW_UP_DAYS } from '../../../../utils/outreach/sending/SendLimitUtility.js'
import {
  VARIANTS,
  pickVariant,
  liveAhead,
  sendsAt,
  stepOf,
  familyHeld,
  familyOf,
  wouldEmptySegment,
} from '../../../../utils/outreach/VariantUtility.js'
import { answersFrom, captureOnFile } from '../../../../../scripts/outreach/database-fixture.js'
import { installFixtureHeldDomains } from '../../../../../scripts/outreach/held-domains-fixture.js'
import {
  AFTERNOON,
  atMidAfternoon,
  settleAddress,
  TRANSPORT,
} from '../../../../../scripts/outreach/send-fixture.js'
import { cases, check, finish, ok, same } from '../../../../../scripts/harness/checks.js'
import { OFFLINE } from '../../../../../scripts/harness/offline.js'

installFixtureHeldDomains()

// Nothing here may reach the network.
globalThis.fetch = OFFLINE

const { forgetDomains } = await import('../../../../utils/outreach/prospects/AddressUtility.js')
const { FOLLOW_UP_COLUMNS } = await import('../QueueService.js')
const { dueAfter, work: sendWork } = await import('../../../../../api/outreach/send.js')

const DAY_MS = 24 * 60 * 60 * 1000

const UNSUB = '11111111-1111-4111-8111-111111111111'

const CONTACTED = {
  id: 'p2',
  name: 'Bayside Electrical',
  town: 'Baytown',
  trade: 'electrician',
  email: 'maria@example.com',
  website: 'https://baysideelectrical.example.com',
  site_kind: 'own',
  audit_score: 31,
  accessibility_score: 88,
  best_practices_score: 96,
  seo_score: 100,
  stage: 'contacted',
  unsub_token: UNSUB,
  // Set aside by the preview routine, so the business is on the cold intro.
  preview_skipped_at: '2026-08-20T18:00:00.000Z',
  // A letter that is still sending, since a business holding a retired one is
  // owed nothing more and every case about a chain running on would be asking
  // about a chain that has closed.
  variant_id: 'slow-site-intro',
  contacted_at: '2026-08-24T18:00:00.000Z',
  step: 1,
  next_due_at: '2026-08-27T18:00:00.000Z',
}

// The lawsuit chain is the only one this sender opens with a first letter.
const SUED = {
  preview_skipped_at: null,
  source: 'courtlistener',
  case_name: 'Doe v. Bayside Electrical',
  case_court: 'District Court, S.D. Texas',
  case_filed_on: '2026-09-30',
}

const FIRST_MESSAGE = {
  id: 'm1',
  prospect_id: 'p2',
  subject: 'Trenton Taylor, TaylorURL',
  provider_id: '<first-1@example.com>',
  sent_at: '2026-08-24T18:00:00.000Z',
}

const SENDING = {
  sending_enabled: true,
  daily_cap: 12,
  from_name: 'TaylorURL',
  from_address: 'studio@example.com',
}
const DRAFTING = { ...SENDING, sending_enabled: false }

const inSegment = segment => {
  const row = {
    ...CONTACTED,
    variant_id: null,
    accessibility_score: 100,
    best_practices_score: 100,
    seo_score: 100,
    ...(segment === 'no-site'
      ? { website: 'https://www.facebook.com/x', site_kind: 'social', audit_score: null }
      : {
          audit_score:
            segment === 'slow-site'
              ? 31
              : segment === 'fair-site'
                ? 67
                : segment === 'sound-site'
                  ? 96
                  : null,
        }),
  }
  if (segment === 'unmeasured') {
    row.audit_score = null
    row.seo_score = null
    row.accessibility_score = null
    row.best_practices_score = null
  }
  return row
}

// A letter written for another source only goes to that source's businesses, through `fits`.
const drawnFirst = segment =>
  VARIANTS.filter(
    entry =>
      entry.segment === segment &&
      !entry.source &&
      stepOf(entry) === 1 &&
      entry.status === 'live' &&
      entry.weight > 0
  )

check('the cold chain is two letters and stops', () => {
  // The cold intro is two letters, so nothing comes after step two.
  for (const segment of SEGMENTS) {
    const row = inSegment(segment)
    same(segmentOf(row), segment, `${segment} row reads as its segment`)
    const first = pickVariant(row, VARIANTS, 0)
    ok(first, `nothing at all for ${segment}`)
    same(first.id, `${segment}-intro`, `the first letter for ${segment}`)
    for (const roll of [0, 0.5, 0.99]) {
      const picked = pickVariant({ ...row, variant_id: first.id }, VARIANTS, roll, 2)
      ok(picked, `nothing at step 2 for ${segment}`)
      same(picked.id, `${segment}-intro-meeting`, `the letter drawn at step 2, roll ${roll}`)
    }
    ok(liveAhead(VARIANTS, segment, 2, 'introduction'), `${segment} has no second letter ahead`)
    for (const step of [3, 4, 13, 120]) {
      ok(
        !VARIANTS.some(
          entry =>
            entry.segment === segment &&
            entry.family === 'introduction' &&
            entry.status === 'live' &&
            sendsAt(entry, step)
        ),
        `${segment} still draws a live letter at step ${step}`
      )
      ok(!liveAhead(VARIANTS, segment, step, 'introduction'), `${segment} runs on to step ${step}`)
    }
  }
})

check('the first letter is drawn once and does not repeat', () => {
  const fresh = { ...CONTACTED, variant_id: null, stage: 'audited' }
  for (const roll of [0, 0.3, 0.6, 0.999]) {
    same(stepOf(pickVariant(fresh, VARIANTS, roll)), 1, `the step at ${roll}`)
    same(pickVariant(fresh, VARIANTS, roll).repeats, false, `what was drawn at ${roll} repeats`)
  }
})

check('the one letter takes the whole share of its segment', () => {
  for (const segment of SEGMENTS) {
    const drawn = drawnFirst(segment)
    same(drawn.map(entry => entry.id).join(), `${segment}-intro`, `the ${segment} letters drawn`)
  }
})

check('every segment opens on the one voice that still writes', () => {
  // A retired letter slipping back into the draw would not be noticed from outside.
  for (const segment of SEGMENTS) {
    const drawn = drawnFirst(segment)
    ok(drawn.length, `${segment} opens on nothing`)
    for (const entry of drawn) {
      same(familyOf(entry), 'introduction', `the family ${entry.id} opens ${segment} on`)
    }
  }
})

check('a chain stays in the family it opened with, whatever else is live', () => {
  for (const segment of SEGMENTS) {
    const row = { ...inSegment(segment), variant_id: `${segment}-intro` }
    same(segmentOf(row), segment, 'the row reads as its segment')
    for (const step of [1, 2]) {
      for (const roll of [0, 0.5, 0.99]) {
        const picked = pickVariant(row, VARIANTS, roll, step)
        ok(picked, `nothing at step ${step} for ${segment}`)
        same(familyOf(picked), 'introduction', `the family drawn at step ${step}, roll ${roll}`)
      }
    }
  }
})

check('a business holding a letter the registry no longer knows is in no family', () => {
  same(familyHeld({ variant_id: null }), null, 'a business holding nothing')
  same(familyHeld({ variant_id: 'retired-long-ago' }), null, 'a letter nothing knows')
  same(familyHeld({ variant_id: 'slow-site-intro' }), 'introduction', 'the cold intro')
  same(familyHeld({ variant_id: 'slow-site-lawsuit' }), 'lawsuit', 'the lawsuit letter')
})

check('the one letter a segment has left may not be paused', () => {
  // The letter covers every step, so pausing it silently skips the whole segment.
  for (const segment of SEGMENTS) {
    same(
      wouldEmptySegment(VARIANTS, `${segment}-intro`, { status: 'paused' }),
      true,
      `pausing the ${segment} letter`
    )
    same(
      wouldEmptySegment(VARIANTS, `${segment}-intro`, { weight: 0 }),
      true,
      `weighting the ${segment} letter to nothing`
    )
  }
})

check('the next letter is owed a set number of days on', () => {
  const at = '2026-08-24T18:00:00.000Z'
  same(
    new Date(dueAfter(at)).getTime() - new Date(at).getTime(),
    FOLLOW_UP_DAYS * DAY_MS,
    'days between letters'
  )
  same(new Date(dueAfter(at, 1)).getTime() - new Date(at).getTime(), DAY_MS, 'one day on')
})

const PROBE_COLUMNS = 'step, next_due_at'

// Tells the run's reads of the businesses apart by the query itself, not by call order,
// so an extra read cannot get another read's fixture. An unknown read throws.
const prospectRead = state => {
  if (state.columns === PROBE_COLUMNS) return 'columns'
  if (state.columns === FOLLOW_UP_COLUMNS) return 'due'
  if (state.where.some(clause => clause.how === 'or')) return 'priority'
  if (state.order.some(by => by.column === 'audit_score')) return 'scored'
  throw new Error(`a read of the businesses the plan does not know: ${state.columns}`)
}

// The sender-week reads (see SenderUtility.js) answer from `select:outreach_messages:roster`.
function messageRead(state) {
  const inbound = state.where.some(
    clause => clause.how === 'eq' && clause.column === 'direction' && clause.value === 'inbound'
  )
  return inbound || state.columns === 'prospect_id, from_address, sent_at, step' ? 'roster' : null
}

function stubDb(plan) {
  const asked = []
  const writes = []
  const answerFor = answersFrom(plan)

  const from = table => {
    const state = { table, op: 'select', payload: null, where: [], order: [], columns: null }
    const chain = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === 'then') {
            const key = `${state.op}:${state.table}`
            const role =
              state.op === 'select' && state.table === 'outreach_prospects'
                ? prospectRead(state)
                : state.op === 'select' && state.table === 'outreach_messages'
                  ? messageRead(state)
                  : null
            asked.push({ key, role, where: state.where })
            if (state.op !== 'select')
              writes.push({ key, payload: state.payload, where: state.where })
            let answer = answerFor(key, role)
            if (state.op === 'insert' && answer?.data && state.payload) {
              const { subject, body_text, body_html, to_address } = state.payload
              answer = {
                ...answer,
                data: { ...answer.data, subject, body_text, body_html, to_address },
              }
            }
            if (state.op === 'update' && answer && !('data' in answer) && state.payload) {
              const id = state.where.find(clause => clause.column === 'id')?.value ?? null
              const { subject, body_text, body_html, to_address } = state.payload
              answer = { ...answer, data: { id, subject, body_text, body_html, to_address } }
            }
            return (resolve, reject) => Promise.resolve(answer).then(resolve, reject)
          }
          return (...args) => {
            if (state.op === 'select' && ['insert', 'update', 'upsert', 'delete'].includes(prop)) {
              state.op = prop
              state.payload = args[0] ?? null
            }
            if (prop === 'select') state.columns = args[0] ?? null
            if (prop === 'order') state.order.push({ column: args[0], options: args[1] ?? null })
            if (['eq', 'is', 'in', 'neq', 'lte', 'gte', 'not', 'or'].includes(prop)) {
              state.where.push({ how: prop, column: args[0], value: args[1] })
            }
            return chain
          }
        },
      }
    )
    return chain
  }

  return { db: { from, storage: captureOnFile }, asked, writes }
}

const drafted = {
  data: { id: 'm2', subject: 'x', body_text: 'x', body_html: 'x', to_address: 'maria@example.com' },
  error: null,
}

// `queue` answers the scored pass, which is where a measured business comes back.
const plan = ({
  due = [],
  queue = [],
  ready = true,
  first = [FIRST_MESSAGE],
  variants = [],
  suppressed = [],
} = {}) => ({
  'select:outreach_variants': { data: variants, error: null },
  'select:outreach_prospects:columns': ready
    ? { data: [], error: null }
    : { data: null, error: { code: '42703', message: 'column "step" does not exist' } },
  'select:outreach_prospects:priority': { data: [], error: null },
  'select:outreach_prospects:scored': { data: queue, error: null },
  'select:outreach_prospects:due': { data: due, error: null },
  'select:outreach_messages:roster': { data: [], error: null },
  // With an empty queue: the day's count, then the first letter a follow-up threads under.
  'select:outreach_messages': [
    { count: 0, error: null },
    { data: first, error: null },
  ],
  'select:suppression': { data: suppressed.map(email => ({ email })), error: null },
  'insert:outreach_messages': drafted,
  'update:outreach_messages': { error: null },
  'update:outreach_prospects': { error: null },
})

forgetDomains()
await settleAddress('maria@example.com')

const inserted = writes => writes.filter(write => write.key === 'insert:outreach_messages')
const prospectWrites = writes => writes.filter(write => write.key === 'update:outreach_prospects')

const sets = (key, column) => write => write.key === key && column in (write.payload ?? {})

check(
  'a business owed a follow-up is sent the next step, threaded under its first letter',
  async () => {
    TRANSPORT.clear()
    const { db, writes, asked } = stubDb(plan({ due: [{ ...CONTACTED }] }))
    const counts = { examined: 0, changed: 0 }

    const answer = await atMidAfternoon(() => sendWork({ db, settings: SENDING, counts }))

    same(answer.followed, 1, 'follow-ups sent')
    same(answer.closed, 0, 'chains closed')
    same(TRANSPORT.sent.length, 1, 'messages handed to the transport')
    const [mail] = TRANSPORT.sent
    same(mail.inReplyTo, FIRST_MESSAGE.provider_id, 'the message it threads under')
    same(mail.references, FIRST_MESSAGE.provider_id, 'the thread it names')

    const [draft] = inserted(writes)
    same(draft.payload.step, 2, 'the step on the message row')
    // Step two is threaded as a reply to the first letter. It has no unsubscribe line of its own,
    // but the List-Unsubscribe header still goes with it.
    same(draft.payload.variant_id, 'slow-site-intro-meeting', 'the letter drawn')
    same(mail.subject, `Re: ${FIRST_MESSAGE.subject}`, `the subject: ${mail.subject}`)
    ok(!/Unsubscribe:/.test(mail.text), 'the second letter carries the unsubscribe line')
    ok(
      String(mail.headers?.['List-Unsubscribe'] ?? '').includes(UNSUB),
      'the second letter went without the List-Unsubscribe header'
    )
    same(
      mail.headers?.['List-Unsubscribe-Post'],
      'List-Unsubscribe=One-Click',
      'the one-click header'
    )

    const moved = writes.find(sets('update:outreach_prospects', 'step'))
    ok(moved, 'the business was not moved on')
    same(moved.payload.step, 2, 'the step on the business')
    same(moved.payload.next_due_at, null, 'a letter owed after the second')
    ok(
      !writes.some(sets('update:outreach_prospects', 'variant_id')),
      'a follow-up stamped the business with a letter'
    )

    const capRead = asked.find(
      call => call.key === 'select:outreach_messages' && call.role === null
    )
    ok(
      capRead.where.some(clause => clause.how === 'or' && /step/.test(String(clause.column))),
      'the cap counted follow-ups'
    )
    const dueRead = asked.find(call => call.role === 'due')
    ok(dueRead, 'the businesses owed a follow-up were never read')
    ok(
      dueRead.where.some(
        clause => clause.how === 'eq' && clause.column === 'stage' && clause.value === 'contacted'
      ),
      'the follow-up read did not ask for contacted businesses alone'
    )
  }
)

check('a business past the second letter is sent nothing more by the cold chain', async () => {
  // Past step two the cold intro has ended, so the sender closes the chain instead of repeating it.
  TRANSPORT.clear()
  const { db } = stubDb(plan({ due: [{ ...CONTACTED, step: 12 }] }))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 0, 'follow-ups sent')
  same(TRANSPORT.sent.length, 0, 'messages handed to the transport')
})

check('the next letter is owed two weeks on', async () => {
  same(FOLLOW_UP_DAYS, 14, 'days between letters')
})

check(
  'a business opened under a retired letter is sent the second letter, not dropped',
  async () => {
    // Businesses part way through a retired letter continue on the live second letter.
    TRANSPORT.clear()
    const laid = { ...CONTACTED, variant_id: 'slow-site-audit' }
    const { db, writes } = stubDb(plan({ due: [laid] }))

    const answer = await atMidAfternoon(() =>
      sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
    )

    same(answer.followed, 1, 'follow-ups sent')
    same(answer.closed, 0, 'chains closed')
    const [mail] = TRANSPORT.sent
    same(inserted(writes)[0]?.payload.variant_id, 'slow-site-intro-meeting', 'the letter drawn')
    same(mail?.subject, `Re: ${FIRST_MESSAGE.subject}`, `the subject: ${mail?.subject}`)
    const moved = writes.find(sets('update:outreach_prospects', 'step'))
    same(moved?.payload.step, 2, 'the step on the business')
    same(moved?.payload.next_due_at, null, 'a letter owed after the second')
  }
)

check('pausing every letter a segment sends holds the chain rather than skipping it', async () => {
  TRANSPORT.clear()
  const paused = VARIANTS.filter(
    entry => entry.segment === 'slow-site' && entry.status === 'live'
  ).map(entry => ({ id: entry.id, status: 'paused', weight: 1 }))
  const { db } = stubDb(plan({ due: [{ ...CONTACTED }], variants: paused }))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 0, 'follow-ups sent')
  same(answer.closed, 1, 'chains closed')
  same(TRANSPORT.sent.length, 0, 'messages handed to the transport')
})

check('an address since held off the list ends the chain without a letter', async () => {
  TRANSPORT.clear()
  const { db, writes } = stubDb({
    ...plan({ due: [{ ...CONTACTED }] }),
    'select:suppression': { data: [{ email: 'maria@example.com' }], error: null },
  })

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 0, 'follow-ups sent')
  same(answer.closed, 1, 'chains closed')
  same(TRANSPORT.sent.length, 0, 'messages handed to the transport')
  same(inserted(writes).length, 0, 'message rows written')
})

check(
  'a business not at contacted, or owed nothing, is left alone whatever the read says',
  async () => {
    TRANSPORT.clear()
    const { db, writes } = stubDb(
      plan({
        due: [
          { ...CONTACTED, stage: 'replied' },
          { ...CONTACTED, id: 'p3', next_due_at: null },
        ],
      })
    )

    const answer = await atMidAfternoon(() =>
      sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
    )

    same(answer.followed, 0, 'follow-ups sent')
    same(answer.closed, 0, 'chains closed')
    same(TRANSPORT.sent.length, 0, 'messages handed to the transport')
    same(writes.length, 0, 'writes made')
  }
)

check('with sending closed, follow-ups wait and nothing is drafted for them', async () => {
  TRANSPORT.clear()
  const { db, writes } = stubDb(plan({ due: [{ ...CONTACTED }] }))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: DRAFTING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 0, 'follow-ups sent')
  same(inserted(writes).length, 0, 'message rows written')
})

check('without the chain’s columns, first letters go and the chain is not read', async () => {
  TRANSPORT.clear()
  const { db, asked, writes } = stubDb(plan({ due: [{ ...CONTACTED }], ready: false }))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 0, 'follow-ups sent')
  // No follow-up read when the chain columns are missing.
  same(
    asked.filter(call => call.key === 'select:outreach_prospects').length,
    3,
    'reads of the businesses'
  )
  ok(
    !asked.some(call => call.role === 'due'),
    'the chain was read over columns the database does not have'
  )
  const capRead = asked.find(call => call.key === 'select:outreach_messages' && call.role === null)
  ok(
    !capRead.where.some(clause => clause.how === 'or'),
    'the cap asked for a column that is not there'
  )
  same(inserted(writes).length, 0, 'message rows written')
})

check('a first letter puts the business on the chain once the columns exist', async () => {
  TRANSPORT.clear()
  const fresh = {
    ...CONTACTED,
    ...SUED,
    id: 'p9',
    stage: 'audited',
    variant_id: null,
    contacted_at: null,
    step: 0,
    next_due_at: null,
  }
  const { db, writes } = stubDb({
    ...plan({ queue: [fresh] }),
    'insert:outreach_messages': {
      data: { ...drafted.data, id: 'm9' },
      error: null,
    },
  })

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.sent, 1, 'first letters sent')
  const [draft] = inserted(writes)
  same(draft.payload.step, 1, 'the step on the first message')
  const moved = prospectWrites(writes).find(write => write.payload?.stage === 'contacted')
  ok(moved, 'the business was not marked contacted')
  same(moved.payload.step, 1, 'the step on the business')
  same(
    moved.payload.next_due_at,
    new Date(AFTERNOON + FOLLOW_UP_DAYS * DAY_MS).toISOString(),
    'when the first follow-up is owed'
  )
})

check(
  'a business the run cannot write to is stepped past, not counted against the run',
  async () => {
    TRANSPORT.clear()
    // Five owed, the first three unsubscribed: the run must step past them to reach the other two.
    const gone = [1, 2, 3].map(at => ({ ...CONTACTED, id: `w${at}`, email: `w${at}@example.com` }))
    const owed = [1, 2].map(at => ({
      ...CONTACTED,
      id: `f${at}`,
      email: `f${at}@example.com`,
      audit_score: 67,
    }))
    for (const row of owed) {
      await settleAddress(row.email)
    }
    const { db } = stubDb(
      plan({
        due: [...gone, ...owed],
        suppressed: gone.map(row => row.email),
        first: owed.map(row => ({ ...FIRST_MESSAGE, prospect_id: row.id })),
      })
    )

    const answer = await atMidAfternoon(() =>
      sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
    )

    same(answer.closed, 3, 'chains closed')
    same(answer.followed, 2, 'follow-ups sent')
    same(TRANSPORT.sent.length, 2, 'messages handed to the transport')
  }
)

check('a draft written before the letters existed is drafted again under one', async () => {
  TRANSPORT.clear()
  const fresh = {
    ...CONTACTED,
    ...SUED,
    id: 'p9',
    stage: 'audited',
    variant_id: null,
    contacted_at: null,
    step: 0,
    next_due_at: null,
  }
  const stale = {
    id: 'm8',
    prospect_id: 'p9',
    subject: 'Bayside Electrical scores 31 out of 100 on mobile',
    body_text: 'the old words',
    body_html: '<p>the old words</p>',
    to_address: 'maria@example.com',
    from_address: 'studio@example.com',
    status: 'drafted',
    variant_id: null,
    created_at: '2026-08-27T17:00:00.000Z',
    sent_at: null,
  }
  const { db, writes } = stubDb({
    ...plan({ queue: [fresh] }),
    'select:outreach_messages': [
      { count: 0, error: null },
      { data: [], error: null },
      { data: [stale], error: null },
      { data: [], error: null },
    ],
  })

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.sent, 1, 'first letters sent')
  same(inserted(writes).length, 0, 'message rows written afresh')
  const rewritten = writes.find(sets('update:outreach_messages', 'variant_id'))
  ok(rewritten, 'the draft was not written again')
  ok(
    rewritten.where.some(clause => clause.column === 'id' && clause.value === stale.id),
    'a different row was written'
  )
  ok(
    rewritten.where.some(clause => clause.column === 'status' && clause.value === 'drafted'),
    'the write did not ask for a row still drafted'
  )
  same(stepOf(VARIANTS.find(entry => entry.id === rewritten.payload.variant_id)), 1, 'the letter')
  same(rewritten.payload.step, 1, 'the step on the row')
  ok(rewritten.payload.body_text !== stale.body_text, 'the words were kept')
  const given = writes.find(sets('update:outreach_prospects', 'variant_id'))
  ok(given, 'the business was not given its letter')
  ok(!given.payload.variant_id.endsWith('-holdout'), 'a drafted business was held out')
})

// A draft is sent as written only on the day and half-day it was written; the letter copy changes
// between days, so an older draft would go out with outdated words.
check('a draft written under a letter, on the day it goes, goes as it was written', async () => {
  TRANSPORT.clear()
  const fresh = {
    ...CONTACTED,
    ...SUED,
    id: 'p9',
    stage: 'audited',
    variant_id: 'slow-site-lawsuit',
  }
  const kept = {
    id: 'm8',
    prospect_id: 'p9',
    subject: 'Bayside Electrical scores 31 out of 100 on mobile',
    body_text: 'the words as reviewed',
    body_html: '<p>the words as reviewed</p>',
    to_address: 'maria@example.com',
    from_address: 'studio@example.com',
    status: 'drafted',
    variant_id: 'slow-site-lawsuit',
    // An hour before the run, so draft and send fall in the same half-day.
    created_at: '2026-08-28T17:00:00.000Z',
    sent_at: null,
  }
  const { db, writes } = stubDb({
    ...plan({ queue: [fresh] }),
    'select:outreach_messages': [
      { count: 0, error: null },
      { data: [], error: null },
      { data: [kept], error: null },
      { data: [], error: null },
    ],
  })

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.sent, 1, 'first letters sent')
  same(inserted(writes).length, 0, 'message rows written afresh')
  ok(
    !writes.some(sets('update:outreach_messages', 'body_text')),
    'a reviewed draft was written over'
  )
  same(TRANSPORT.sent[0]?.text, kept.body_text, 'the words handed to the transport')
})

check('a draft held past its own day is written again before it goes', async () => {
  // Same half-day, different date: an older draft would carry outdated copy, so it is recomposed.
  TRANSPORT.clear()
  const fresh = {
    ...CONTACTED,
    ...SUED,
    id: 'p9',
    stage: 'audited',
    variant_id: 'slow-site-lawsuit',
  }
  const overnight = {
    id: 'm8',
    prospect_id: 'p9',
    subject: 'Bayside Electrical scores 31 out of 100 on mobile',
    body_text: 'the words as they stood a week ago',
    body_html: '<p>the words as they stood a week ago</p>',
    to_address: 'maria@example.com',
    from_address: 'studio@example.com',
    status: 'drafted',
    variant_id: 'slow-site-lawsuit',
    // Same hour yesterday, so only the date differs.
    created_at: '2026-08-27T18:00:00.000Z',
    sent_at: null,
  }
  const { db, writes } = stubDb({
    ...plan({ queue: [fresh] }),
    'select:outreach_messages': [
      { count: 0, error: null },
      { data: [], error: null },
      { data: [overnight], error: null },
      { data: [], error: null },
    ],
  })

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.sent, 1, 'first letters sent')
  same(inserted(writes).length, 0, 'message rows written afresh')
  const rewritten = writes.find(sets('update:outreach_messages', 'body_text'))
  ok(rewritten, 'a draft written yesterday went out with yesterday’s words')
  // The letter is still live, so the business keeps it.
  same(rewritten.payload.variant_id, overnight.variant_id, 'the letter written under')
  ok(rewritten.payload.body_text !== overnight.body_text, 'the stored words were kept')
  same(TRANSPORT.sent[0]?.text, rewritten.payload.body_text, 'the words handed to the transport')
})

check('a draft written under a retired family is written again before it goes', async () => {
  // A queued draft under a retired letter is recomposed under a live one.
  TRANSPORT.clear()
  const fresh = { ...CONTACTED, ...SUED, id: 'p9', stage: 'audited', variant_id: 'slow-site-audit' }
  const laid = {
    id: 'm8',
    prospect_id: 'p9',
    subject: 'Bayside Electrical scores 31 out of 100 on mobile',
    body_text: 'the laid-out words',
    body_html: '<p>the laid-out words</p>',
    to_address: 'maria@example.com',
    from_address: 'studio@example.com',
    status: 'drafted',
    variant_id: 'slow-site-audit',
    created_at: '2026-08-27T17:00:00.000Z',
    sent_at: null,
  }
  const { db, writes } = stubDb({
    ...plan({ queue: [fresh] }),
    'select:outreach_messages': [
      { count: 0, error: null },
      { data: [], error: null },
      { data: [laid], error: null },
      { data: [], error: null },
    ],
  })

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.sent, 1, 'first letters sent')
  same(inserted(writes).length, 0, 'message rows written afresh')
  const rewritten = writes.find(sets('update:outreach_messages', 'variant_id'))
  ok(rewritten, 'the draft was not written again')
  same(rewritten.payload.variant_id, 'slow-site-lawsuit', 'the letter written under')
  ok(TRANSPORT.sent[0]?.text !== laid.body_text, 'the laid-out words went as they were')

  // Both rows must name the same letter, or the follow-up opens in another letter's family.
  const given = writes.find(sets('update:outreach_prospects', 'variant_id'))
  ok(given, 'the business kept the retired letter on its row')
  same(given.payload.variant_id, rewritten.payload.variant_id, 'the letter on the business')
  ok(
    given.where.some(one => one.column === 'variant_id' && one.value === laid.variant_id),
    'the write could overturn a letter another run had settled'
  )
})

await finish()

console.log(`outreach follow-ups: ${cases.length} checks passed`)
