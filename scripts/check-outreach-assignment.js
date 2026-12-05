/**
 * Proves that a business is given one message, keeps it, is only ever given
 * one it can carry, and that both rows say which one it was.
 *
 * Every failure here is silent. A business rolled twice gets a follow-up that
 * reads as a different company writing. A template that quotes a score reaching
 * a row with none prints a hole where the figure should be. A segment nobody
 * has written for sends a message with no opener in it. A message row and a
 * prospect row naming different ids leaves the results counting one thing and
 * the follow-up opening on another. None of it throws, and all of it has gone
 * out by the time anybody reads the row.
 *
 * `pickVariant` is walked directly, since it is a function of the row, the
 * registry and a roll it is handed. The send job is then driven through `work`
 * against a database stand-in, with sending closed so nothing reaches a
 * transport, and the writes it makes are read back for the ids they carry.
 *
 *   npm run check:outreach-assignment
 */

process.env.OUTREACH_SMTP_USER = 'studio@example.com'
process.env.OUTREACH_SMTP_PASSWORD = 'not-a-password'
process.env.OUTREACH_SEND_ARMED = 'true'

import { SEGMENTS, segmentOf } from '../lib/outreach/segments.js'
import {
  HOLDOUTS,
  VARIANTS,
  holdoutId,
  pickVariant,
  variantById,
} from '../lib/outreach/variants.js'
import { CANDIDATE_COLUMNS, queueFor } from '../lib/outreach/queue.js'

// Nothing here may reach the network. The address check is settled below
// against a resolver that answers from here, and the capture is found already
// stored, so a path that reaches this is a path that was not stubbed.
globalThis.fetch = () => {
  throw new Error('a check reached the network')
}

const nodemailer = (await import('nodemailer')).default
const { checkAddress, forgetDomains } = await import('../lib/outreach/address.js')
const { compose, work: sendWork } = await import('../api/outreach/send.js')

const cases = []
const check = (name, run) => cases.push([name, run])

const same = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, wanted ${want}`)
}

const ok = (condition, what) => {
  if (!condition) throw new Error(what)
}

/** The reason a call refused, or nothing where it did not refuse. */
async function refusal(run) {
  try {
    await run()
  } catch (cause) {
    return cause.message
  }
  return null
}

// ── The rows ─────────────────────────────────────────────────────────────

const UNSUB = '11111111-1111-4111-8111-111111111111'

const BASE = {
  town: 'Baytown',
  trade: 'plumber',
  email: 'owner@example.com',
  unsub_token: UNSUB,
  variant_id: null,
}

/** A business with no site of its own, waiting where its kind waits. */
const SOCIAL = {
  ...BASE,
  id: 'p1',
  name: 'Baytown Plumbing',
  website: 'https://www.facebook.com/baytownplumbing',
  site_kind: 'social',
  audit_score: null,
  stage: 'enriched',
}

// Each business answers on its own address. The queue writes one message per
// address however many listings carry it, so two businesses sharing one would
// reach the sender as one. Every address sits at the one domain the resolver
// below is settled for.

/** A business whose slow site was measured. */
const SCORED = {
  ...BASE,
  id: 'p2',
  name: 'Bayside Electrical',
  email: 'maria@example.com',
  website: 'https://baysideelectrical.example.com',
  site_kind: 'own',
  audit_score: 31,
  accessibility_score: 88,
  best_practices_score: 96,
  seo_score: 100,
  stage: 'audited',
}

/** A business the audit passed through without a figure. */
const UNMEASURED = {
  ...BASE,
  id: 'p3',
  name: 'Northside Lawn Care',
  email: 'pat@example.com',
  website: 'https://northsidelawn.example.com',
  site_kind: 'own',
  audit_score: null,
  stage: 'audited',
}

const row = over => ({ ...SCORED, ...over })

/** A registry entry with the fields the picker reads, and nothing it does not. */
const entry = over => ({
  id: 'one',
  name: 'One',
  segment: 'slow-site',
  status: 'live',
  weight: 1,
  needs: [],
  open: () => ({}),
  ...over,
})

// ── Choosing ─────────────────────────────────────────────────────────────

check('a business already holding a variant keeps it whatever the roll', () => {
  // Re-qualified under another segment since, and the first message still
  // stands: a follow-up under another id reads as a different company writing.
  const held = row({ variant_id: 'no-site-listing' })
  for (const roll of [0, 0.5, 0.99]) {
    same(pickVariant(held, VARIANTS, roll)?.id, 'no-site-listing', `the pick at ${roll}`)
  }
})

check('a held variant is kept even once it has been paused', () => {
  const paused = VARIANTS.map(one =>
    one.id === 'no-site-listing' ? { ...one, status: 'paused' } : one
  )
  same(
    pickVariant(row({ variant_id: 'no-site-listing' }), paused, 0.5)?.id,
    'no-site-listing',
    'the pick'
  )
})

check('a held id the registry no longer knows fits nothing, and is not rolled again', () => {
  same(pickVariant(row({ variant_id: 'retired-long-ago' }), VARIANTS, 0), null, 'the pick')
})

check('a variant is never given to a row missing something it needs', () => {
  const registry = [entry({ needs: ['accessibility_score'] })]
  same(pickVariant(row({ accessibility_score: null }), registry, 0), null, 'a null reading')
  same(pickVariant(row({ accessibility_score: undefined }), registry, 0), null, 'an absent reading')
  same(pickVariant(row({ accessibility_score: 0 }), registry, 0)?.id, 'one', 'a reading of nought')
  same(pickVariant(row({ accessibility_score: 88 }), registry, 0)?.id, 'one', 'a reading')
})

check('a segment with no live variant fits nothing', () => {
  const registry = [entry({ status: 'paused' }), entry({ id: 'two', status: 'draft' })]
  same(pickVariant(SCORED, registry, 0), null, 'the pick among paused and draft')
  same(pickVariant(UNMEASURED, VARIANTS, 0), null, 'the pick for a business nothing measured')
  same(pickVariant(SCORED, [], 0), null, 'the pick from an empty registry')
})

check('a variant is only chosen for the segment it is written for', () => {
  const registry = [entry({ segment: 'no-site' })]
  same(pickVariant(SCORED, registry, 0), null, 'a slow site offered a no-site message')
  same(pickVariant(SOCIAL, registry, 0)?.id, 'one', 'a no-site business offered it')
})

check('a variant weighing nothing is never chosen', () => {
  const registry = [entry({ id: 'none', weight: 0 }), entry({ id: 'some', weight: 1 })]
  for (const roll of [0, 0.5, 0.999]) {
    same(pickVariant(SCORED, registry, roll)?.id, 'some', `the pick at ${roll}`)
  }
  same(
    pickVariant(SCORED, [entry({ weight: 0 })], 0),
    null,
    'the pick when nothing weighs anything'
  )
})

check('the roll lands in proportion to the weights', () => {
  const registry = [entry({ id: 'light', weight: 1 }), entry({ id: 'heavy', weight: 3 })]
  for (const roll of [0, 0.1, 0.249]) {
    same(pickVariant(SCORED, registry, roll)?.id, 'light', `the pick at ${roll}`)
  }
  for (const roll of [0.25, 0.5, 0.999]) {
    same(pickVariant(SCORED, registry, roll)?.id, 'heavy', `the pick at ${roll}`)
  }
})

check('a roll off the scale still lands on a variant', () => {
  const registry = [entry({ id: 'first' }), entry({ id: 'last' })]
  same(pickVariant(SCORED, registry, 1)?.id, 'last', 'a roll of one')
  same(pickVariant(SCORED, registry, 7)?.id, 'last', 'a roll past one')
  same(pickVariant(SCORED, registry, -1)?.id, 'first', 'a roll under nought')
  same(pickVariant(SCORED, registry, Number.NaN)?.id, 'first', 'a roll that is not a number')
  same(pickVariant(SCORED, registry)?.id, 'first', 'no roll')
})

check('the registry handed in is the one read, not the code’s own', () => {
  const registry = [entry({ id: 'elsewhere' })]
  same(pickVariant(SCORED, registry, 0)?.id, 'elsewhere', 'the pick')
})

check('a letter with a test on the row is chosen only where the row passes it', () => {
  // The gate on the column is what refuses a row with nothing to test, so a
  // letter names the column it tests as well as testing it.
  const short = row({ seo_score: 60 })
  const tested = [
    entry({ id: 'tested', needs: ['seo_score'], when: business => business.seo_score < 90 }),
  ]
  same(pickVariant(short, tested, 0.5)?.id, 'tested', 'a row that passes')
  same(pickVariant(row({ seo_score: 100 }), tested, 0.5), null, 'a row that fails')
  same(pickVariant(row({ seo_score: null }), tested, 0.5), null, 'a row with nothing to test')
})

check('the roll spreads one kind of business across every letter written for it', () => {
  const short = row({ seo_score: 60 })
  // The first letters alone: a follow-up is drawn at its own step, never here.
  const written = VARIANTS.filter(one => one.segment === 'slow-site' && (one.step ?? 1) === 1).map(
    one => one.id
  )
  ok(written.length > 1, 'only one letter is written for a slow site')
  const chosen = new Set()
  for (let step = 0; step < written.length; step += 1) {
    chosen.add(pickVariant(short, VARIANTS, (step + 0.5) / written.length).id)
  }
  same([...chosen].sort().join(' '), [...written].sort().join(' '), 'the letters chosen')
})

check('a letter the row fails the test for takes no slice of the draw', () => {
  // The scored business is sound on SEO, so the search reading is out and the
  // draw runs over the two left, which a roll near the end lands on the last of.
  const picked = pickVariant(SCORED, VARIANTS, 0.999)
  same(picked.id, 'slow-site-holding', 'the last slice')
  for (const roll of [0, 0.3, 0.6, 0.999]) {
    ok(
      pickVariant(SCORED, VARIANTS, roll).id !== 'slow-site-search',
      `the search reading was chosen at ${roll} for a site sound on SEO`
    )
  }
})

check('every kind of business the registry writes for is given the variant for its kind', () => {
  const fits = {
    'no-site': SOCIAL,
    'slow-site': SCORED,
    'fair-site': row({ audit_score: 67 }),
    'sound-site': row({ audit_score: 96, accessibility_score: 100, best_practices_score: 100 }),
  }
  for (const segment of SEGMENTS) {
    if (segment === 'unmeasured') continue
    const business = fits[segment]
    same(segmentOf(business), segment, 'the fitting business reads as its own segment')
    for (const roll of [0, 0.99]) {
      const picked = pickVariant(business, VARIANTS, roll)
      ok(picked, `nothing fits a ${segment} business`)
      same(picked.segment, segment, `the variant's segment at ${roll}`)
    }
  }
})

check('choosing reads the row and leaves it as it was', () => {
  const before = JSON.stringify(SCORED)
  const first = pickVariant(SCORED, VARIANTS, 0.3)
  const second = pickVariant(SCORED, VARIANTS, 0.3)
  same(second, first, 'two picks with one roll')
  same(JSON.stringify(SCORED), before, 'the row after choosing')
})

check('the candidate read carries the variant a business already holds', () => {
  const columns = CANDIDATE_COLUMNS.split(',').map(column => column.trim())
  ok(columns.includes('variant_id'), 'variant_id is not read with the candidate')
})

// ── The holdout ──────────────────────────────────────────────────────────

/** The holdouts with one segment's holding a weight, the way the console sets one. */
const holding = (segment, weight) =>
  HOLDOUTS.map(entry => (entry.segment === segment ? { ...entry, weight } : entry))

check('the holdout takes the last slice of the draw, in proportion to its weight', () => {
  const holdouts = holding('slow-site', 1)
  same(pickVariant(SCORED, VARIANTS, 0, holdouts).id, 'slow-site-audit', 'a roll of nought')
  same(
    pickVariant(SCORED, VARIANTS, 0.25, holdouts).id,
    'slow-site-audit',
    'a roll in the first half'
  )
  const held = pickVariant(SCORED, VARIANTS, 0.75, holdouts)
  same(held.id, holdoutId('slow-site'), 'a roll in the second half')
  same(held.holdout, true, 'whether what was drawn says it is a holdout')
  same(held.open, null, 'what a holdout opens with')
})

check('a holdout weighing nothing takes no business, whatever the roll', () => {
  const letter = (picked, what) => {
    ok(picked && !picked.holdout, `${what}: a business was held`)
    ok(typeof picked.open === 'function', `${what}: what was drawn cannot be opened`)
  }
  letter(pickVariant(SCORED, VARIANTS, 0.999), 'the code’s own holdouts')
  letter(pickVariant(SCORED, VARIANTS, 0.999, holding('slow-site', 0)), 'a stored nought')
  const other = pickVariant(SOCIAL, VARIANTS, 0.999, holding('slow-site', 9))
  letter(other, 'another segment’s holdout')
  same(other.segment, 'no-site', 'the segment of what another segment’s holdout left alone')
})

check('nothing is held out of a segment with nothing live to send', () => {
  const paused = VARIANTS.map(entry =>
    entry.segment === 'slow-site' ? { ...entry, status: 'paused' } : entry
  )
  same(pickVariant(SCORED, paused, 0.999, holding('slow-site', 9)), null, 'the draw')
})

check('a business already held out stays held out', () => {
  const kept = pickVariant({ ...SCORED, variant_id: holdoutId('slow-site') }, VARIANTS, 0)
  same(kept.id, holdoutId('slow-site'), 'what a held business holds')
  same(kept.holdout, true, 'whether it is a holdout')
})

check('a business held out leaves the queue for good', () => {
  const queue = queueFor({
    candidates: [{ ...SCORED, variant_id: holdoutId('slow-site') }, { ...SOCIAL }],
    held: new Set(),
    messages: new Map(),
    sending: false,
  })
  same(queue.length, 1, 'businesses in the queue')
  same(queue[0].id, SOCIAL.id, 'the business left in it')
})

// ── Composing ────────────────────────────────────────────────────────────

check('a composed message says which variant it was written under', () => {
  const message = compose(SCORED, null, null)
  same(message.variant, 'slow-site-audit', 'the id')
  same(
    message.subject,
    variantById('slow-site-audit').open(SCORED, '', null).subject,
    'the subject'
  )
})

check('a variant handed to the composer is the one it opens with', () => {
  const listing = variantById('no-site-listing')
  const message = compose(SCORED, null, null, listing)
  same(message.variant, 'no-site-listing', 'the id')
  same(message.subject, 'no website of your own', `the subject reads: ${message.subject}`)
})

check('a business nothing fits is refused rather than sent an empty message', () => {
  let refused = null
  try {
    compose(UNMEASURED, null, null)
  } catch (cause) {
    refused = cause.message
  }
  ok(refused && refused.includes('unmeasured'), `the composer answered: ${refused}`)
})

// ── The database stand-in ────────────────────────────────────────────────

/**
 * A client that answers every query from a plan, and records what was asked.
 *
 * The same stand-in the outreach write checks drive the jobs against, with two
 * additions: the filters a write names are kept, since the prospect's variant
 * is written under a filter that has to be there, and the storage bucket
 * answers that the capture is already on file, so no picture is fetched.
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
            asked.push(key)
            if (state.op !== 'select')
              writes.push({ key, payload: state.payload, where: state.where })
            const answer = answerFor(key)
            return (resolve, reject) => Promise.resolve(answer).then(resolve, reject)
          }
          return (...args) => {
            if (state.op === 'select' && ['insert', 'update', 'upsert', 'delete'].includes(prop)) {
              state.op = prop
              state.payload = args[0] ?? null
            }
            if (['eq', 'is', 'in', 'neq'].includes(prop)) {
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

/** A refusal shaped the way a Supabase client reports one. */
const refused = what => ({ data: null, error: { message: what } })

/** The row a drafted message reads back as. */
const drafted = {
  data: { id: 'm1', subject: 'x', body_text: 'x', body_html: 'x', to_address: 'owner@example.com' },
  error: null,
}

/** A message already composed for a business, which a run delivers rather than writes. */
const DRAFTED = {
  id: 'm9',
  prospect_id: 'p2',
  subject: 'Bayside Electrical scores 31 out of 100 on mobile',
  body_text: 'text',
  body_html: '<p>html</p>',
  to_address: 'maria@example.com',
  status: 'drafted',
  created_at: '2026-08-29T17:00:00.000Z',
  sent_at: null,
}

/** The reads a send run makes before it reaches its queue. */
const sendPlan = (candidates, extra = {}) => ({
  'select:outreach_messages': [
    { count: 0, error: null },
    { data: [], error: null },
  ],
  'select:outreach_prospects': { data: candidates, error: null },
  'select:suppression': { data: [], error: null },
  'insert:outreach_messages': drafted,
  'update:outreach_prospects': { error: null },
  ...extra,
})

/** The instant every send case is run at, and the one the address is settled at. */
const AFTERNOON = new Date('2026-08-29T18:00:00.000Z').getTime()

/** The clock the send path is run against, held inside the sending window. */
async function atMidAfternoon(run) {
  const Real = Date
  const fixed = AFTERNOON
  class Frozen extends Real {
    constructor(...args) {
      return args.length ? new Real(...args) : new Real(fixed)
    }
    static now() {
      return fixed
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
      return { messageId: '<delivered-1@example.com>' }
    },
  })
  return { sent, clear: () => sent.splice(0, sent.length) }
})()

forgetDomains()
await checkAddress(null, 'owner@example.com', {
  now: AFTERNOON,
  resolveMx: async () => [{ exchange: 'mx.example.com', priority: 10 }],
})

/** Sending closed, so every run writes drafts and reaches no transport. */
const DRAFTING = {
  sending_enabled: false,
  daily_cap: 12,
  from_name: 'TaylorURL',
  from_address: 'studio@example.com',
}

/** Sending open, for the one case that has to deliver a draft already written. */
const SENDING = { ...DRAFTING, sending_enabled: true }

const inserted = writes => writes.filter(write => write.key === 'insert:outreach_messages')
const given = writes =>
  writes.filter(
    write => write.key === 'update:outreach_prospects' && 'variant_id' in (write.payload ?? {})
  )

// ── The send job ─────────────────────────────────────────────────────────

check('a drafted message and its business both carry the variant chosen', async () => {
  const { db, writes } = stubDb(sendPlan([{ ...SOCIAL }, { ...SCORED }]))
  const counts = { examined: 0, changed: 0 }

  const answer = await withRoll(0, () =>
    atMidAfternoon(() => sendWork({ db, settings: DRAFTING, counts }))
  )

  same(answer.drafted, 2, 'messages drafted')
  same(answer.unmatched, 0, 'businesses nothing fits')
  const drafts = inserted(writes)
  same(drafts.length, 2, 'message rows written')
  // The business with no site of its own goes first, ahead of every scored one.
  same(drafts[0].payload.variant_id, 'no-site-listing', 'the first draft')
  same(drafts[1].payload.variant_id, 'slow-site-audit', 'the second draft')

  const held = given(writes)
  same(held.length, 2, 'businesses given a variant')
  same(held[0].payload.variant_id, 'no-site-listing', 'the first business')
  same(held[1].payload.variant_id, 'slow-site-audit', 'the second business')
  for (const write of held) {
    ok(write.payload.variant_assigned_at, 'the moment it was given is not written')
    ok(
      write.where.some(one => one.how === 'eq' && one.column === 'id'),
      'the write does not name the business'
    )
    ok(
      write.where.some(
        one => one.how === 'is' && one.column === 'variant_id' && one.value === null
      ),
      'the write could overturn a variant already held'
    )
  }
})

check('a business already holding a variant is not rolled again', async () => {
  // A slow site that was first written to as a no-site business keeps that
  // conversation, and its row is not written to again.
  const { db, writes } = stubDb(sendPlan([{ ...SCORED, variant_id: 'no-site-listing' }]))

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: DRAFTING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.drafted, 1, 'messages drafted')
  same(inserted(writes)[0].payload.variant_id, 'no-site-listing', 'the draft')
  same(given(writes).length, 0, 'variant writes to a business already holding one')
})

check('a business nothing fits is left where it stands, and the run goes on', async () => {
  const { db, writes, asked } = stubDb(sendPlan([{ ...UNMEASURED }, { ...SOCIAL }]))
  const counts = { examined: 0, changed: 0 }

  const answer = await atMidAfternoon(() => sendWork({ db, settings: DRAFTING, counts }))

  same(answer.unmatched, 1, 'businesses nothing fits')
  same(answer.drafted, 1, 'messages drafted')
  same(counts.changed, 1, 'rows counted as changed')
  same(inserted(writes).length, 1, 'message rows written')
  same(inserted(writes)[0].payload.prospect_id, 'p1', 'the business drafted for')
  ok(
    !writes.some(write => write.where.some(one => one.column === 'id' && one.value === 'p3')),
    'the business nothing fits was written to'
  )
  ok(!asked.includes('upsert:subscribers'), 'a draft put somebody on the list')
})

check('a refused variant write stops the run', async () => {
  const { db, writes } = stubDb(
    sendPlan([{ ...SOCIAL }], { 'update:outreach_prospects': refused('variant write refused') })
  )
  const counts = { examined: 0, changed: 0 }

  const why = await atMidAfternoon(() =>
    refusal(() => sendWork({ db, settings: DRAFTING, counts }))
  )

  same(why, 'variant write refused', 'the reason the run gave')
  same(inserted(writes).length, 1, 'the draft written before the refusal')
  same(counts.changed, 0, 'rows counted as changed')
})

check('a draft already written is delivered as it was, and nothing is chosen for it', async () => {
  TRANSPORT.clear()
  const { db, writes, asked } = stubDb(
    sendPlan([{ ...SCORED }], {
      'select:outreach_messages': [
        { count: 0, error: null },
        { data: [DRAFTED], error: null },
      ],
      'update:outreach_messages': { error: null },
    })
  )

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: SENDING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.sent, 1, 'messages sent')
  same(TRANSPORT.sent.length, 1, 'messages handed to the transport')
  same(TRANSPORT.sent[0].subject, DRAFTED.subject, 'the subject that went out')
  ok(!asked.includes('insert:outreach_messages'), 'a second draft was written over the first')
  same(given(writes).length, 0, 'variant writes for a business whose draft already stood')
})

check('a variant paused in the console is not chosen', async () => {
  // Every letter for the segment is paused, since one left live would be chosen.
  const { db, writes } = stubDb(
    sendPlan([{ ...SCORED }], {
      'select:outreach_variants': {
        data: VARIANTS.filter(one => one.segment === 'slow-site').map(one => ({
          id: one.id,
          status: 'paused',
          weight: 1,
        })),
        error: null,
      },
    })
  )

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: DRAFTING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.unmatched, 1, 'businesses nothing fits')
  same(answer.drafted, 0, 'messages drafted')
  same(inserted(writes).length, 0, 'message rows written')
})

check('a business already holding a paused variant is still written to under it', async () => {
  const { db, writes } = stubDb(
    sendPlan([{ ...SCORED, variant_id: 'slow-site-audit' }], {
      'select:outreach_variants': {
        data: [{ id: 'slow-site-audit', status: 'paused', weight: 1 }],
        error: null,
      },
    })
  )

  const answer = await atMidAfternoon(() =>
    sendWork({ db, settings: DRAFTING, counts: { examined: 0, changed: 0 } })
  )

  same(answer.drafted, 1, 'messages drafted')
  same(inserted(writes)[0].payload.variant_id, 'slow-site-audit', 'the draft')
})

check('a database without the variant settings sends under the code’s own defaults', async () => {
  const { db, writes } = stubDb(
    sendPlan([{ ...SCORED }], {
      'select:outreach_variants': {
        data: null,
        error: { code: '42P01', message: 'relation "outreach_variants" does not exist' },
      },
    })
  )

  const answer = await withRoll(0, () =>
    atMidAfternoon(() => sendWork({ db, settings: DRAFTING, counts: { examined: 0, changed: 0 } }))
  )

  same(answer.drafted, 1, 'messages drafted')
  same(inserted(writes)[0].payload.variant_id, 'slow-site-audit', 'the draft')
})

/** The send path run with the roll pinned, so a check can put a business where it likes. */
async function withRoll(roll, run) {
  const real = Math.random
  Math.random = () => roll
  try {
    return await run()
  } finally {
    Math.random = real
  }
}

check('a business drawn into the holdout is recorded as held and sent nothing', async () => {
  const { db, writes } = stubDb(
    sendPlan([{ ...SCORED }], {
      'select:outreach_variants': {
        data: [{ id: holdoutId('slow-site'), status: 'live', weight: 1 }],
        error: null,
      },
    })
  )
  const counts = { examined: 0, changed: 0 }

  const answer = await withRoll(0.999, () =>
    atMidAfternoon(() => sendWork({ db, settings: DRAFTING, counts }))
  )

  same(answer.held, 1, 'businesses held out')
  same(answer.drafted, 0, 'messages drafted')
  same(answer.unmatched, 0, 'businesses nothing fits')
  same(inserted(writes).length, 0, 'message rows written')
  const held = given(writes)
  same(held.length, 1, 'businesses given an id')
  same(held[0].payload.variant_id, holdoutId('slow-site'), 'the id given')
  ok(held[0].payload.variant_assigned_at, 'the moment it was held is not written')
  ok(
    held[0].where.some(
      one => one.how === 'is' && one.column === 'variant_id' && one.value === null
    ),
    'the write could overturn a variant already held'
  )
  same(counts.changed, 1, 'rows changed')
})

check('the same holdout leaves a business the roll misses to its variant', async () => {
  const { db, writes } = stubDb(
    sendPlan([{ ...SCORED }], {
      'select:outreach_variants': {
        data: [{ id: holdoutId('slow-site'), status: 'live', weight: 1 }],
        error: null,
      },
    })
  )

  const answer = await withRoll(0.001, () =>
    atMidAfternoon(() => sendWork({ db, settings: DRAFTING, counts: { examined: 0, changed: 0 } }))
  )

  same(answer.held, 0, 'businesses held out')
  same(answer.drafted, 1, 'messages drafted')
  same(inserted(writes)[0].payload.variant_id, 'slow-site-audit', 'the draft')
})

check('a business already held out is not examined again', async () => {
  const { db, writes } = stubDb(sendPlan([{ ...SCORED, variant_id: holdoutId('slow-site') }]))
  const counts = { examined: 0, changed: 0 }

  const answer = await atMidAfternoon(() => sendWork({ db, settings: DRAFTING, counts }))

  same(answer.queue ?? counts.examined, 0, 'businesses examined')
  same(inserted(writes).length, 0, 'message rows written')
  same(given(writes).length, 0, 'businesses given an id')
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
  console.error(`\n${failures.length} of ${cases.length} outreach assignment checks failed`)
  process.exit(1)
}

console.log(`outreach assignment: ${cases.length} checks passed`)
