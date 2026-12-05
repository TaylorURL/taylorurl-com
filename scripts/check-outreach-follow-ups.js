/**
 * Proves that a business written to is put on a chain, that each follow-up is
 * the next step's letter threaded under the first, that the chain ends where
 * it should and waits where it should, and that none of it counts against
 * the day's cap or runs before the columns it needs exist.
 *
 * Every failure here is silent in production. A follow-up drawn from the
 * first letters sends the same opener twice. A chain that does not end sends
 * a ninth letter. A follow-up counted against the cap starves the first
 * letters. A run that reads a column the database does not have yet stops
 * every send over it. So the picker is walked directly, and the send job is
 * driven through `work` against a database stand-in and a transport that
 * reaches no network, and the writes it makes are read back.
 *
 *   npm run check:outreach-follow-ups
 */

process.env.OUTREACH_SMTP_USER = 'studio@example.com'
process.env.OUTREACH_SMTP_PASSWORD = 'not-a-password'
process.env.OUTREACH_SEND_ARMED = 'true'

import { SEGMENTS, segmentOf } from '../lib/outreach/segments.js'
import { FOLLOW_UP_DAYS } from '../lib/outreach/limits.js'
import {
  HOLDOUTS,
  VARIANTS,
  pickVariant,
  shareOf,
  stepOf,
  stepRegistered,
  wouldEmptySegment,
} from '../lib/outreach/variants.js'

// Nothing here may reach the network.
globalThis.fetch = () => {
  throw new Error('a check reached the network')
}

const nodemailer = (await import('nodemailer')).default
const { checkAddress, forgetDomains } = await import('../lib/outreach/address.js')
const { dueAfter, work: sendWork } = await import('../api/outreach/send.js')

const cases = []
const check = (name, run) => cases.push([name, run])

const same = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, wanted ${want}`)
}

const ok = (condition, what) => {
  if (!condition) throw new Error(what)
}

const DAY_MS = 24 * 60 * 60 * 1000

// ── The rows ─────────────────────────────────────────────────────────────

const UNSUB = '11111111-1111-4111-8111-111111111111'

/** A business one letter in, owed the next since yesterday. */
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
  variant_id: 'slow-site-audit',
  contacted_at: '2026-08-25T18:00:00.000Z',
  step: 1,
  next_due_at: '2026-08-28T18:00:00.000Z',
}

/** The first letter that business was sent, as the mail server filed it. */
const FIRST_MESSAGE = {
  id: 'm1',
  prospect_id: 'p2',
  subject: 'Bayside Electrical scores 31 out of 100 on mobile',
  provider_id: '<first-1@example.com>',
  sent_at: '2026-08-25T18:00:00.000Z',
}

const SENDING = {
  sending_enabled: true,
  daily_cap: 12,
  from_name: 'TaylorURL',
  from_address: 'studio@example.com',
}
const DRAFTING = { ...SENDING, sending_enabled: false }

// ── Choosing ─────────────────────────────────────────────────────────────

const steps = segment =>
  [...new Set(VARIANTS.filter(entry => entry.segment === segment).map(stepOf))].sort(
    (one, two) => one - two
  )

check('a later step is drawn among the letters registered for it and no other', () => {
  for (const segment of SEGMENTS.filter(one => one !== 'unmeasured')) {
    const row = {
      ...CONTACTED,
      ...(segment === 'no-site'
        ? { website: 'https://www.facebook.com/x', site_kind: 'social', audit_score: null }
        : {}),
      audit_score: segment === 'slow-site' ? 31 : segment === 'fair-site' ? 67 : 96,
      accessibility_score: 100,
      best_practices_score: 100,
      seo_score: 100,
    }
    if (segment === 'no-site') row.audit_score = null
    same(segmentOf(row), segment, 'the row reads as its segment')
    for (const step of steps(segment).slice(1)) {
      for (const roll of [0, 0.5, 0.99]) {
        const picked = pickVariant(row, VARIANTS, roll, HOLDOUTS, step)
        ok(picked, `nothing at step ${step} for ${segment}`)
        same(stepOf(picked), step, `the step of what was drawn at ${roll}`)
        same(picked.segment, segment, `the segment of what was drawn at ${roll}`)
        ok(!picked.holdout, 'a holdout was drawn at a later step')
      }
    }
  }
})

check('the first letter a business holds does not decide its follow-up', () => {
  const picked = pickVariant(CONTACTED, VARIANTS, 0, HOLDOUTS, 2)
  ok(picked && picked.id !== CONTACTED.variant_id, 'the follow-up is the first letter again')
  same(stepOf(picked), 2, 'the step drawn')
})

check('a holdout weighing anything takes no slice of a later step', () => {
  const holding = HOLDOUTS.map(entry =>
    entry.segment === 'slow-site' ? { ...entry, weight: 100 } : entry
  )
  for (const roll of [0.5, 0.999]) {
    const picked = pickVariant(CONTACTED, VARIANTS, roll, holding, 2)
    ok(picked && !picked.holdout, `a business was held at step 2 at ${roll}`)
  }
})

check('a first-letter draw never lands on a follow-up', () => {
  const fresh = { ...CONTACTED, variant_id: null, stage: 'audited' }
  for (const roll of [0, 0.3, 0.6, 0.999]) {
    same(stepOf(pickVariant(fresh, VARIANTS, roll)), 1, `the step at ${roll}`)
  }
})

check('a step is registered up to the end of the chain and not past it', () => {
  for (const segment of SEGMENTS.filter(one => one !== 'unmeasured')) {
    const last = steps(segment).at(-1)
    for (let step = 1; step <= last; step += 1) {
      ok(stepRegistered(VARIANTS, segment, step), `${segment} has nothing at step ${step}`)
    }
    ok(!stepRegistered(VARIANTS, segment, last + 1), `${segment} runs past step ${last}`)
  }
  ok(!stepRegistered(VARIANTS, 'unmeasured', 1), 'the unmeasured have a letter')
})

check('a share is read against the letters at the same step alone', () => {
  const lone = VARIANTS.find(entry => entry.segment === 'slow-site' && stepOf(entry) === 3)
  same(shareOf(VARIANTS, lone.id), 100, 'a letter alone at its step')
  const first = VARIANTS.filter(entry => entry.segment === 'slow-site' && stepOf(entry) === 1)
  const share = shareOf(VARIANTS, first[0].id)
  same(Math.round(share), Math.round(100 / first.length), 'a first letter among its own')
})

check('the only letter at a later step may be paused; the only first letter may not', () => {
  const later = VARIANTS.find(entry => entry.segment === 'no-site' && stepOf(entry) === 2)
  same(wouldEmptySegment(VARIANTS, later.id, { status: 'paused' }), false, 'a follow-up')
  const firsts = VARIANTS.filter(entry => entry.segment === 'no-site' && stepOf(entry) === 1)
  const oneLeft = VARIANTS.map(entry =>
    entry.segment === 'no-site' && stepOf(entry) === 1 && entry.id !== firsts[0].id
      ? { ...entry, status: 'paused' }
      : entry
  )
  same(
    wouldEmptySegment(oneLeft, firsts[0].id, { status: 'paused' }),
    true,
    'the last first letter'
  )
})

check('the next letter is owed a set number of days on', () => {
  const at = '2026-08-25T18:00:00.000Z'
  same(
    new Date(dueAfter(at)).getTime() - new Date(at).getTime(),
    FOLLOW_UP_DAYS * DAY_MS,
    'days between letters'
  )
  same(new Date(dueAfter(at, 1)).getTime() - new Date(at).getTime(), DAY_MS, 'one day on')
})

// ── The database stand-in ────────────────────────────────────────────────

/**
 * A client that answers every query from a plan, and records what was asked.
 * The same stand-in the assignment check drives the job against, with the
 * `or` filter kept as well, since that is how the cap leaves follow-ups out.
 */
function stubDb(plan) {
  const asked = []
  const writes = []
  const pending = new Map()

  const answerFor = key => {
    const planned = plan[key]
    if (planned === undefined) return { data: [], error: null, count: 0 }
    if (!Array.isArray(planned)) return planned
    const at = pending.get(key) ?? 0
    pending.set(key, at + 1)
    return planned[Math.min(at, planned.length - 1)]
  }

  const from = table => {
    const state = { table, op: 'select', payload: null, where: [] }
    const chain = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === 'then') {
            const key = `${state.op}:${state.table}`
            asked.push({ key, where: state.where })
            if (state.op !== 'select')
              writes.push({ key, payload: state.payload, where: state.where })
            let answer = answerFor(key)
            // A row read back from an insert carries what was written, the
            // way the database's own answer does.
            if (state.op === 'insert' && answer?.data && state.payload) {
              const { subject, body_text, body_html, to_address } = state.payload
              answer = {
                ...answer,
                data: { ...answer.data, subject, body_text, body_html, to_address },
              }
            }
            // A row written over and read back carries what was written and
            // the id the write named, the way the database's own answer does.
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

  const storage = {
    from: () => ({
      list: async (_, { search }) => ({ data: [{ name: search }], error: null }),
      getPublicUrl: path => ({ data: { publicUrl: `https://shots.example.com/${path}` } }),
      upload: async () => ({ error: null }),
    }),
  }

  return { db: { from, storage }, asked, writes }
}

/** The row a drafted message reads back as. */
const drafted = {
  data: { id: 'm2', subject: 'x', body_text: 'x', body_html: 'x', to_address: 'maria@example.com' },
  error: null,
}

/**
 * The reads a run makes, in the order it makes them. The prospects table is
 * asked three times: whether the chain's columns exist, who is owed a first
 * letter, and who is owed a follow-up.
 */
const plan = ({ due = [], ready = true, first = [FIRST_MESSAGE], variants = [] } = {}) => ({
  'select:outreach_variants': { data: variants, error: null },
  'select:outreach_prospects': [
    ready
      ? { data: [], error: null }
      : { data: null, error: { code: '42703', message: 'column "step" does not exist' } },
    { data: [], error: null },
    { data: due, error: null },
  ],
  'select:outreach_messages': [
    { count: 0, error: null },
    { data: first, error: null },
  ],
  'select:suppression': { data: [], error: null },
  'insert:outreach_messages': drafted,
  'update:outreach_messages': { error: null },
  'update:outreach_prospects': { error: null },
})

/** The instant every run is held at: mid-afternoon on a sending day. */
const AFTERNOON = new Date('2026-08-29T18:00:00.000Z').getTime()

async function atMidAfternoon(run) {
  const Real = Date
  class Frozen extends Real {
    constructor(...args) {
      return args.length ? new Real(...args) : new Real(AFTERNOON)
    }
    static now() {
      return AFTERNOON
    }
  }
  globalThis.Date = Frozen
  try {
    return await run()
  } finally {
    globalThis.Date = Real
  }
}

/** A transport that answers like a mail server and reaches no network. */
const TRANSPORT = (() => {
  const sent = []
  nodemailer.createTransport = () => ({
    sendMail: async message => {
      sent.push(message)
      return { messageId: '<delivered-2@example.com>' }
    },
  })
  return { sent, clear: () => sent.splice(0, sent.length) }
})()

forgetDomains()
await checkAddress(null, 'maria@example.com', {
  now: AFTERNOON,
  resolveMx: async () => [{ exchange: 'mx.example.com', priority: 10 }],
})

const inserted = writes => writes.filter(write => write.key === 'insert:outreach_messages')
const prospectWrites = writes => writes.filter(write => write.key === 'update:outreach_prospects')

// ── The send job ─────────────────────────────────────────────────────────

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
    ok(mail.subject.startsWith('Re: '), `the subject: ${mail.subject}`)

    const [draft] = inserted(writes)
    same(draft.payload.step, 2, 'the step on the message row')
    same(
      stepOf(VARIANTS.find(entry => entry.id === draft.payload.variant_id)),
      2,
      'the letter drawn'
    )
    ok(draft.payload.subject.startsWith('Re: '), 'the stored subject')

    const moved = prospectWrites(writes).find(write => 'step' in (write.payload ?? {}))
    ok(moved, 'the business was not moved on')
    same(moved.payload.step, 2, 'the step on the business')
    same(
      moved.payload.next_due_at,
      new Date(AFTERNOON + FOLLOW_UP_DAYS * DAY_MS).toISOString(),
      'when the next letter is owed'
    )
    ok(
      !prospectWrites(writes).some(write => 'variant_id' in (write.payload ?? {})),
      'a follow-up stamped the business with a letter'
    )

    const capRead = asked.find(call => call.key === 'select:outreach_messages')
    ok(
      capRead.where.some(clause => clause.how === 'or' && /step/.test(String(clause.column))),
      'the cap counted follow-ups'
    )
    const dueRead = asked.filter(call => call.key === 'select:outreach_prospects')[2]
    ok(
      dueRead.where.some(
        clause => clause.how === 'eq' && clause.column === 'stage' && clause.value === 'contacted'
      ),
      'the follow-up read did not ask for contacted businesses alone'
    )
  }
)

check('a business at the end of its chain is owed nothing more', async () => {
  TRANSPORT.clear()
  const last = Math.max(...steps('slow-site'))
  const { db, writes } = stubDb(plan({ due: [{ ...CONTACTED, step: last }] }))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 0, 'follow-ups sent')
  same(answer.closed, 1, 'chains closed')
  same(TRANSPORT.sent.length, 0, 'messages handed to the transport')
  const closed = prospectWrites(writes).find(write => 'next_due_at' in (write.payload ?? {}))
  ok(closed, 'the chain was not closed')
  same(closed.payload.next_due_at, null, 'the due date after the chain')
})

check('the letter before the last owes the last and then no more', async () => {
  TRANSPORT.clear()
  const last = Math.max(...steps('slow-site'))
  const { db, writes } = stubDb(plan({ due: [{ ...CONTACTED, step: last - 1 }] }))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 1, 'follow-ups sent')
  const moved = prospectWrites(writes).find(write => 'step' in (write.payload ?? {}))
  same(moved.payload.step, last, 'the step on the business')
  same(moved.payload.next_due_at, null, 'nothing owed after the last letter')
})

check('a step whose letters are all paused waits rather than skipping', async () => {
  TRANSPORT.clear()
  const paused = VARIANTS.filter(entry => entry.segment === 'slow-site' && stepOf(entry) === 2).map(
    entry => ({ id: entry.id, status: 'paused', weight: 1 })
  )
  const { db, writes } = stubDb(plan({ due: [{ ...CONTACTED }], variants: paused }))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.followed, 0, 'follow-ups sent')
  same(answer.deferred, 1, 'follow-ups deferred')
  same(TRANSPORT.sent.length, 0, 'messages handed to the transport')
  same(prospectWrites(writes).length, 0, 'writes to the business')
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
  same(
    asked.filter(call => call.key === 'select:outreach_prospects').length,
    2,
    'reads of the businesses'
  )
  const capRead = asked.find(call => call.key === 'select:outreach_messages')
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
    id: 'p9',
    stage: 'audited',
    variant_id: null,
    contacted_at: null,
    step: 0,
    next_due_at: null,
  }
  const { db, writes } = stubDb({
    ...plan(),
    'select:outreach_prospects': [
      { data: [], error: null },
      { data: [fresh], error: null },
      { data: [], error: null },
    ],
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

check('a paused step is stepped past, and the businesses behind it are written to', async () => {
  TRANSPORT.clear()
  const paused = VARIANTS.filter(entry => entry.segment === 'slow-site' && stepOf(entry) === 2).map(
    entry => ({ id: entry.id, status: 'paused', weight: 1 })
  )
  // Five owed, the first three on a step with nothing switched on. A run that
  // took the first FOLLOW_UPS_PER_RUN off the list and stopped would write to
  // one of them; one that steps past what it cannot write to reaches both of
  // the others.
  const waiting = [1, 2, 3].map(at => ({ ...CONTACTED, id: `w${at}`, email: `w${at}@example.com` }))
  const owed = [1, 2].map(at => ({
    ...CONTACTED,
    id: `f${at}`,
    email: `f${at}@example.com`,
    audit_score: 67,
  }))
  for (const row of owed) {
    await checkAddress(null, row.email, {
      now: AFTERNOON,
      resolveMx: async () => [{ exchange: 'mx.example.com', priority: 10 }],
    })
  }
  const { db } = stubDb(
    plan({
      due: [...waiting, ...owed],
      variants: paused,
      first: owed.map(row => ({ ...FIRST_MESSAGE, prospect_id: row.id })),
    })
  )

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.deferred, 3, 'follow-ups deferred')
  same(answer.followed, 2, 'follow-ups sent')
  same(TRANSPORT.sent.length, 2, 'messages handed to the transport')
})

check('a draft written before the letters existed is drafted again under one', async () => {
  TRANSPORT.clear()
  const fresh = {
    ...CONTACTED,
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
    status: 'drafted',
    variant_id: null,
    created_at: '2026-08-28T17:00:00.000Z',
    sent_at: null,
  }
  const { db, writes } = stubDb({
    ...plan(),
    'select:outreach_prospects': [
      { data: [], error: null },
      { data: [fresh], error: null },
      { data: [], error: null },
    ],
    'select:outreach_messages': [
      { count: 0, error: null },
      { data: [stale], error: null },
      { data: [], error: null },
    ],
  })

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.sent, 1, 'first letters sent')
  same(inserted(writes).length, 0, 'message rows written afresh')
  const rewritten = writes.find(
    write => write.key === 'update:outreach_messages' && 'variant_id' in (write.payload ?? {})
  )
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
  const given = prospectWrites(writes).find(write => 'variant_id' in (write.payload ?? {}))
  ok(given, 'the business was not given its letter')
  ok(!given.payload.variant_id.endsWith('-holdout'), 'a drafted business was held out')
})

check('a draft written under a letter goes as it was written', async () => {
  TRANSPORT.clear()
  const fresh = { ...CONTACTED, id: 'p9', stage: 'audited', variant_id: 'slow-site-audit' }
  const kept = {
    id: 'm8',
    prospect_id: 'p9',
    subject: 'Bayside Electrical scores 31 out of 100 on mobile',
    body_text: 'the words as reviewed',
    body_html: '<p>the words as reviewed</p>',
    to_address: 'maria@example.com',
    status: 'drafted',
    variant_id: 'slow-site-audit',
    created_at: '2026-08-28T17:00:00.000Z',
    sent_at: null,
  }
  const { db, writes } = stubDb({
    ...plan(),
    'select:outreach_prospects': [
      { data: [], error: null },
      { data: [fresh], error: null },
      { data: [], error: null },
    ],
    'select:outreach_messages': [
      { count: 0, error: null },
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
    !writes.some(
      write => write.key === 'update:outreach_messages' && 'body_text' in (write.payload ?? {})
    ),
    'a reviewed draft was written over'
  )
  same(TRANSPORT.sent[0]?.text, kept.body_text, 'the words handed to the transport')
})

// ── Run them ────────────────────────────────────────────────────────────

const failures = []
for (const [name, run] of cases) {
  try {
    await run()
  } catch (cause) {
    failures.push(`${name}: ${cause.message}`)
  }
}

if (failures.length) {
  for (const failure of failures) console.error(failure)
  console.error(`\n${failures.length} of ${cases.length} outreach follow-up checks failed`)
  process.exit(1)
}

console.log(`outreach follow-ups: ${cases.length} checks passed`)
