/**
 * Proves reviving skipped prospects and re-measuring sites keep their refusals: typed reasons stay,
 * live rule words stay, and a re-measure never overwrites a claimed row. No sockets are opened.
 */

import {
  HELD_REASON,
  OVERSIZED_HOST_TERMS,
  OVERSIZED_TERMS,
  STUDIO_REASON,
  UNSELLABLE,
  brandReason,
  chainDomainReason,
  closedReason,
  corporateReason,
  ownedReason,
  rowRuleWrote,
} from '../ExclusionUtility.js'
import { asked, filtered, rows, stubDb } from '../../../../../scripts/outreach/database-fixture.js'
import { installFixtureHeldDomains } from '../../../../../scripts/outreach/held-domains-fixture.js'
import { cases, check, finish, ok, same } from '../../../../../scripts/harness/checks.js'

installFixtureHeldDomains()

/**
 * The prospect writes the sweep made: every write except the retry's, which alone reads at
 * 'unreachable'.
 */
const sweptWrites = queries =>
  asked(queries, 'update:outreach_prospects').filter(
    query => !filtered(query, 'eq', 'stage', 'unreachable')
  )

check('every reason a row rule composes is one the sweep can take back', () => {
  const written = [
    HELD_REASON,
    STUDIO_REASON,
    ownedReason,
    closedReason(),
    ...UNSELLABLE.map(rule => rule.reason),
    ...OVERSIZED_TERMS.map(term => `too large: ${term}`),
    ...OVERSIZED_HOST_TERMS.map(term => `too large: ${term} in the domain`),
    brandReason('Roto-Rooter'),
    chainDomainReason('publicstorage.com', 3),
  ]
  for (const reason of written) {
    ok(rowRuleWrote(reason), `a rule wrote "${reason}" and the sweep does not recognise it`)
  }
})

check('a size word taken out of a list leaves its own rows a way back', () => {
  // Spelled out rather than mapped off the lists, so removing a term from a list cannot take this
  // assertion with it.
  for (const reason of [
    'too large: manufacturing',
    'too large: manufacturer',
    'too large: manufacturers',
    'too large: industries',
    'too large: corporation',
    'too large: manufacturing in the domain',
    'too large: industries in the domain',
    'too large: corporation in the domain',
  ]) {
    ok(rowRuleWrote(reason), `rows stopped by "${reason}" have no way back to the queue`)
  }
})

check('a reason read off a site is not taken back while the lists still hold it', () => {
  // Without this, rowRuleOf answers null, the sweep revives the row and the enricher skips it again,
  // every run.
  ok(!rowRuleWrote(corporateReason(['investor relations'])), 'a mark settles it alone')
  ok(!rowRuleWrote(corporateReason(['hiring through taleo.net'])), 'a hiring system does too')
  ok(!rowRuleWrote(corporateReason(['leadership team', 'our locations'])), 'two live hints')
  // A reason naming as many signs as one prints may have been cut short, and
  // the sign that decided it is the one that did not fit.
  ok(
    !rowRuleWrote(corporateReason(['careers', 'our locations', 'headquarters'])),
    'a reason at the cap may be hiding a fourth sign'
  )
})

check('a reason the lists can no longer write is taken back once', () => {
  ok(rowRuleWrote(corporateReason(['careers', 'headquarters'])), 'both words have left the lists')
  ok(rowRuleWrote(corporateReason(['employee portal'])), 'one hint is under the bar on its own')
})

check('a sentence somebody typed is never taken back', () => {
  const typed = [
    'called them, they already have a guy',
    'not a real business',
    'too large',
    'too large: site carries',
    'too large: site carries a lot of corporate stuff',
    'national chain',
    'chain domain',
    '',
    null,
    undefined,
  ]
  for (const reason of typed) {
    ok(!rowRuleWrote(reason), `a hand skip reading "${reason}" would be undone by the sweep`)
  }
})

check('a hand skip cannot pass itself off as the one reason read by its shape', () => {
  // The chain domain reason is not drawn from a list, so it is matched on its whole format; a typed
  // sentence about a chain must not match.
  ok(rowRuleWrote(chainDomainReason('publicstorage.com', 3)), 'the chain domain format moved')
  ok(!rowRuleWrote('chain domain, three of them'), 'a sentence about a chain reads as the rule')
  ok(!rowRuleWrote('chain domain: they run a lot of these'), 'a typed reason reads as the rule')
  ok(!rowRuleWrote('national chain: they are one'), 'a brand nobody listed reads as the rule')
})

const { work: enrichWork } = await import('../../../../../api/outreach/enrich.js')

/** One stored row, at whatever stage and reason a case is about. */
const stored = (over = {}) => ({
  id: 'p1',
  name: 'Baytown Plumbing',
  trade: 'plumber',
  website: 'https://baytownplumbing.com',
  email: null,
  town: 'Baytown',
  stage: 'skipped',
  skip_reason: HELD_REASON,
  ...over,
})

/** A sweep over these stored rows, with nothing waiting at 'found'. */
async function sweepOver(data) {
  const { db, queries } = stubDb({
    'select:outreach_prospects': [rows(data), rows([])],
    'update:outreach_prospects': rows(data.map(row => ({ id: row.id }))),
  })
  const counts = { examined: 0, changed: 0 }
  const report = await enrichWork({ db, counts })
  return { report, queries, counts }
}

check('a skipped row no rule catches any more goes back to found', async () => {
  // The held list is edited by hand, so a domain coming off it is the ordinary way a rule lapses.
  const { report, queries } = await sweepOver([stored({ skip_reason: HELD_REASON })])
  same(report.taken, 1, 'the row was not taken back')

  const [write] = sweptWrites(queries)
  ok(write, 'nothing was written')
  same(write.payload.stage, 'found', 'the row was not put back at found')
  same(write.payload.skip_reason, null, 'the reason was left on the row')
})

check('taking a row back names the stage and the reason it was read at', async () => {
  // A row skipped by hand between the read and the write must not be overwritten.
  const { queries } = await sweepOver([stored({ skip_reason: HELD_REASON })])
  const [write] = sweptWrites(queries)
  ok(filtered(write, 'eq', 'stage', 'skipped'), 'the write did not name the stage it read')
  ok(filtered(write, 'eq', 'skip_reason', HELD_REASON), 'the write did not name the reason it read')
})

check('a skipped row a rule still catches is left where it is', async () => {
  // Held by its own domain, which is still on the list.
  const held = stored({ website: 'https://taylorurl.com', skip_reason: STUDIO_REASON })
  const { report, queries } = await sweepOver([held])
  same(report.taken, 0, 'a row a rule still catches was taken back')
  same(sweptWrites(queries).length, 0, 'a still-held row was written to')
})

check('a business that has reopened is taken back without anybody editing a list', async () => {
  // Trading status lapses on its own: sourcing writes the map's new answer and the sweep revives it.
  ok(rowRuleWrote(closedReason()), 'a shop that reopened would stay skipped for good')

  const shut = stored({ skip_reason: closedReason(), business_status: 'CLOSED_PERMANENTLY' })
  same((await sweepOver([shut])).report.taken, 0, 'a business still shut was taken back')

  const open = stored({ skip_reason: closedReason(), business_status: 'OPERATIONAL' })
  same((await sweepOver([open])).report.taken, 1, 'a business that reopened was left skipped')
})

check('a skipped row is never written to say it is skipped again', async () => {
  // Every twenty minutes, against every row the lists still hold. The write
  // would change nothing and move updated_at on all of them.
  const { queries } = await sweepOver([
    stored({ website: 'https://taylorurl.com', skip_reason: STUDIO_REASON }),
  ])
  for (const write of asked(queries, 'update:outreach_prospects')) {
    ok(write.payload.stage !== 'skipped', 'a skipped row was skipped a second time')
  }
})

check('a row stopped by a size word since taken out comes back', async () => {
  // Rows skipped for a size word are never read again, so the sweep must recognise the sentence once
  // the word leaves the lists.
  const filed = stored({
    name: 'Ellis Fabrication Industries',
    skip_reason: 'too large: industries',
  })
  const { report, queries } = await sweepOver([filed])
  same(report.taken, 1, "the row skipped as 'too large: industries' was not taken back")
  const [write] = sweptWrites(queries)
  same(write.payload.stage, 'found', 'the row was not put back at found')
})

check('a hand skip survives the sweep', async () => {
  const typed = stored({ skip_reason: 'called them, they already have a guy' })
  const { report, queries } = await sweepOver([typed])
  same(report.taken, 0, 'a business a person took out was put back by the sweep')
  same(sweptWrites(queries).length, 0, 'a hand skip was written to')
})

check('a row a rule now catches is still skipped on the way through', async () => {
  // The sweep reads the rules in both directions, and the direction it already
  // had has to go on working.
  const caught = stored({ stage: 'audited', skip_reason: null, name: 'Baytown Aggregates' })
  const { report, queries } = await sweepOver([caught])
  same(report.skipped, 1, 'a row the size rule catches was not skipped')
  const [write] = asked(queries, 'update:outreach_prospects')
  same(write.payload.stage, 'skipped', 'the row was not moved to skipped')
})

check('the sweep counts only the rows that came back', async () => {
  // Two guards ride on the write, so what was asked for and what changed are
  // different numbers, and a run reporting the first says nothing.
  const { db, queries } = stubDb({
    'select:outreach_prospects': [rows([stored()]), rows([])],
    'update:outreach_prospects': rows([]),
  })
  const report = await enrichWork({ db, counts: { examined: 0, changed: 0 } })
  same(report.taken, 0, 'a write that changed nothing was counted as a row taken back')
  same(sweptWrites(queries).length, 1, 'the write was never attempted')
})

/** The writes the retry made, which are the ones that read at 'unreachable'. */
const retryWrites = queries =>
  asked(queries, 'update:outreach_prospects').filter(query =>
    filtered(query, 'eq', 'stage', 'unreachable')
  )
const retryWrite = queries => retryWrites(queries)[0]

check('a site that never answered is offered back to the queue', async () => {
  // A site down for a minute says nothing about whether it publishes an address, so it is asked again.
  const { queries } = await sweepOver([])
  const write = retryWrite(queries)
  ok(write, 'nothing was ever offered back')
  same(write.payload.stage, 'found', 'the row was not put back at found')
  same(write.payload.skip_reason, null, 'the old failure was left on the row')
})

/** The dead ends, and whether a row carrying each one still names a site. */
const DEAD_ENDS = [
  ['the site did not answer', true],
  ['no address published on the site', true],
  ['no site of their own, and a number on the listing', false],
  ['no site of their own, and no number on the listing', false],
  ['no website listed', false],
]

check('every dead end is asked again on its own clock', async () => {
  // Each reason comes back at its own age. The last is the old no-site wording, listed so those rows
  // are reread and rewritten.
  const { queries } = await sweepOver([])
  const writes = retryWrites(queries)
  same(writes.length, DEAD_ENDS.length, 'a kind of dead end was never offered back')
  for (const [reason] of DEAD_ENDS) {
    ok(
      writes.some(write => filtered(write, 'eq', 'skip_reason', reason)),
      `a row reading "${reason}" is never looked at again`
    )
  }
  for (const write of writes) {
    ok(filtered(write, 'is', 'email'), 'a row that already has an address would be taken back')
    ok(filtered(write, 'lt', 'updated_at'), 'nothing bounds how often a site is asked again')
  }
})

check('only the dead ends about a site the row names insist on one', async () => {
  // Failed-site reasons require a website on the row; no-site reasons require none, or the query
  // would match nothing.
  const { queries } = await sweepOver([])
  for (const [reason, fromASite] of DEAD_ENDS) {
    const write = retryWrites(queries).find(one => filtered(one, 'eq', 'skip_reason', reason))
    ok(write, `"${reason}" was never asked for`)
    same(
      filtered(write, 'not', 'website'),
      fromASite,
      `whether "${reason}" was asked for with a website on the row`
    )
  }
})

/**
 * One enrichment run over a batch of one, against a planned web: the only case that reaches the
 * no-website search.
 */
async function enrichOne(prospect, answer) {
  const { db, queries } = stubDb({
    'select:outreach_prospects': [rows([]), rows([prospect])],
    'update:outreach_prospects': rows([{ id: prospect.id }]),
  })
  const real = globalThis.fetch
  globalThis.fetch = answer
  try {
    const counts = { examined: 0, changed: 0 }
    const report = await enrichWork({ db, counts })
    const write = asked(queries, 'update:outreach_prospects').find(query =>
      filtered(query, 'eq', 'id', prospect.id)
    )
    return { report, write, queries }
  } finally {
    globalThis.fetch = real
  }
}

/** A listing Google carried no website for, which is where the search starts. */
const listed = (over = {}) => ({
  id: 'n1',
  name: 'Baytown Plumbing',
  town: 'Baytown',
  trade: 'plumber',
  website: null,
  phone: '(281) 555-0134',
  business_status: 'OPERATIONAL',
  ...over,
})

/** A web where nothing a business of that name would have registered answers. */
const nothingAnswers = async () => {
  throw new Error('did not answer')
}

check('a listing with no website is searched for one before anything is said', async () => {
  // Google not listing a site is not proof there is none.
  let asked = 0
  const { write } = await enrichOne(listed(), async url => {
    asked += 1
    return { ok: true, url, text: async () => '<p>Baytown Plumbing, Baytown 281-555-0134</p>' }
  })
  same(asked, 1, 'candidates tried before one proved')
  same(write.payload.stage, 'found', 'a site that was found was not put back to be read')
  same(write.payload.website, 'https://baytownplumbing.com', 'the site written onto the row')
  same(write.payload.site_kind, 'own', 'the kind written onto the row')
})

check('a site the search found is counted as found rather than as a dead end', async () => {
  // The row returns at 'found' for the next run, so reporting it unreachable would be wrong.
  const { report } = await enrichOne(listed(), async url => ({
    ok: true,
    url,
    text: async () => '<p>Baytown Plumbing, Baytown 281-555-0134</p>',
  }))
  same(report.found, 1, 'a rescued row was not counted as found')
  same(report.unreachable, 0, 'a rescued row was counted as a dead end')
})

check('a business with no site is filed as one, with the way in the listing carries', async () => {
  // Nothing found under any name: the row lacks an address, and the reason says the listed number is
  // the route left.
  const withPhone = await enrichOne(listed(), nothingAnswers)
  same(withPhone.write.payload.stage, 'unreachable', 'the stage')
  same(withPhone.write.payload.site_kind, 'none', 'the kind')
  same(
    withPhone.write.payload.skip_reason,
    'no site of their own, and a number on the listing',
    'the reason on a listing carrying a number'
  )

  const without = await enrichOne(listed({ phone: null }), nothingAnswers)
  same(
    without.write.payload.skip_reason,
    'no site of their own, and no number on the listing',
    'the reason on a listing carrying none'
  )
})

check('a number too broken to dial is read as no number rather than as one', async () => {
  // site-search.js decides what counts as a number, so a row never claims an undialable one.
  const { write } = await enrichOne(listed({ phone: 'ask for Ray' }), nothingAnswers)
  same(
    write.payload.skip_reason,
    'no site of their own, and no number on the listing',
    'the reason'
  )
})

check('the search is given the number the listing carries', async () => {
  // A page with the listing's own ten digits is that business's page; without the column the search
  // proves nothing.
  const asking = []
  const { write, queries } = await enrichOne(listed({ name: 'Gulf Coast Welding' }), async url => {
    asking.push(url)
    return { ok: true, url, text: async () => '<p>Call us on 281-555-0134</p>' }
  })
  const [, batch] = asked(queries, 'select:outreach_prospects')
  ok(batch.columns.includes('phone'), 'the batch is read without the number the search needs')
  same(asking[0], 'https://gulfcoastwelding.com', 'the domain asked for first')
  same(write.payload.stage, 'found', 'a page carrying the listing number proved nothing')
})

process.env.GOOGLE_PAGESPEED_API_KEY = 'not-a-key'
const {
  work: auditWork,
  afterFailure,
  BATCH: AUDIT_BATCH,
} = await import('../../../../../api/outreach/audit.js')

check('a re-measure that fails keeps the reading the row already had', () => {
  // A site slow to answer today is not a business out of reach. It was measured
  // once, the number stands, and the send queue keeps it.
  const after = afterFailure({ again: true, audit_attempts: 2 })
  same(after.stage, undefined, 'a failed re-measure walked a measured business back a stage')
  same(after.audit_attempts, 3, 'the count did not rise')
  same(after.skip_reason, undefined, 'a failed re-measure wrote a reason over the row')
})

check('a first reading that fails often enough still stops', () => {
  // Existing behaviour the re-measure must keep.
  same(afterFailure({ audit_attempts: 1 }).stage, undefined, 'one refusal stopped a row')
  same(
    afterFailure({ audit_attempts: 2 }).stage,
    'unreachable',
    'a site that refuses every time is still being asked'
  )
})

/** One prospect as either queue hands it over. */
const measurable = (id, over = {}) => ({
  id,
  website: `https://${id}.example.com`,
  site_kind: null,
  audit_attempts: 0,
  ...over,
})

/** What PageSpeed answers with, so a run reaching the report opens no socket. */
const REPORT = {
  ok: true,
  status: 200,
  json: async () => ({
    lighthouseResult: { categories: { performance: { score: 0.42 } }, audits: {} },
  }),
}

/** A run of the audit job over these two queues, against a report that is a fixture. */
async function auditOver({ waiting = [], stale = [] } = {}) {
  const { db, queries } = stubDb({
    'select:outreach_prospects': [rows(waiting), rows(stale)],
    'update:outreach_prospects': rows([{ id: 'written' }]),
  })
  const real = globalThis.fetch
  globalThis.fetch = async () => REPORT
  try {
    const counts = { examined: 0, changed: 0 }
    const report = await auditWork({ db, counts })
    return { report, queries }
  } finally {
    globalThis.fetch = real
  }
}

check('a stale reading is asked for at audited, under the attempt limit, with a site', async () => {
  const { queries } = await auditOver()
  const reads = asked(queries, 'select:outreach_prospects')
  same(reads.length, 2, 'the stale queue was not read')

  const [, stale] = reads
  ok(filtered(stale, 'eq', 'stage', 'audited'), 'a row past audited would be re-measured')
  ok(filtered(stale, 'lt', 'audit_at'), 'every reading would be taken again, not the stale ones')
  ok(filtered(stale, 'lt', 'audit_attempts'), 'a dead site would take the spare capacity for good')
  ok(filtered(stale, 'not', 'website'), 'a row with no site would be measured')
})

check('a full batch of first readings leaves nothing to refresh', async () => {
  // A business with no number cannot be written to, so the backlog takes the whole run before any
  // refresh. The batch size is the job's own so the case tracks it.
  const waiting = Array.from({ length: AUDIT_BATCH }, (_, at) => measurable(`w${at}`))
  const { queries } = await auditOver({ waiting })
  same(
    asked(queries, 'select:outreach_prospects').length,
    1,
    'a re-measure held up a first reading'
  )
})

check('a re-measure is written only while the row still stands at audited', async () => {
  // The send job also reads 'audited', so this stops a row drifting from the number its message quoted.
  const { queries } = await auditOver({ stale: [measurable('s1')] })
  const [write] = asked(queries, 'update:outreach_prospects')
  ok(write, 'the re-measure wrote nothing')
  ok(filtered(write, 'eq', 'stage', 'audited'), 'a re-measure would land on a row already sent to')
})

check('a first reading is written whatever the row has since become', async () => {
  // Only the re-measure has this guard; an enriched row is in nobody else's queue.
  const { queries } = await auditOver({ waiting: [measurable('w1')] })
  const [write] = asked(queries, 'update:outreach_prospects')
  ok(write, 'the first reading wrote nothing')
  ok(!filtered(write, 'eq', 'stage'), 'a first reading was held to a stage')
})

await finish()

console.log(`outreach lifecycle: ${cases.length} checks passed`)
