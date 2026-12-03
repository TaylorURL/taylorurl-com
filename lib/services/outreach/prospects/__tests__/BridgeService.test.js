// A broken bridge fails silently: no prospect filed, or a second row for one business. Only these checks catch it.
//   npm run check:speed-check-bridge

import { ASKED_EMAIL_SOURCE, bridge, prospectFromCheck } from '../BridgeService.js'
import { ASKED_SOURCE, ranksAhead } from '../../../../utils/outreach/sending/RankUtility.js'
import { asked, filtered, rows, stubDb } from '../../../../../scripts/outreach/database-fixture.js'
import { installFixtureHeldDomains } from '../../../../../scripts/outreach/held-domains-fixture.js'
import { cases, check, finish, ok, quietly, same } from '../../../../../scripts/harness/checks.js'

installFixtureHeldDomains()

// The plan answers the bridge's three reads in order: replay guard, address match, site match.
async function bridgeOver(reading, plan = {}) {
  const { db, queries } = stubDb({
    'select:outreach_prospects': [
      rows(plan.bridged ?? []),
      rows(plan.byEmail ?? []),
      rows(plan.bySite ?? []),
    ],
    'update:outreach_prospects': plan.update ?? rows([]),
    'insert:outreach_prospects': plan.insert ?? { data: { id: 'made' }, error: null },
  })
  const result = await bridge(db, reading)
  return { result, queries }
}

const reading = over => ({
  id: 'sc-1',
  email: 'Owner@Example.com',
  site: 'https://example.com/',
  host: 'example.com',
  caller_hash: 'a-hash',
  suppressed: false,
  status: 'done',
  score: 38,
  accessibility_score: 71,
  best_practices_score: 82,
  seo_score: 90,
  band: 'slow',
  audit_raw: { lighthouseResult: { categories: {} } },
  shot_url: null,
  created_at: '2026-09-01T14:00:00.000Z',
  finished_at: '2026-09-01T14:00:47.000Z',
  ...over,
})

check('a check still running does not become a prospect', () => {
  // A check in flight has a row but no score; filing it would queue a reading that does not exist.
  const running = reading({ status: 'running', score: null, finished_at: null })
  same(prospectFromCheck(running), null, 'a running check')
})

check('a check that failed does not become a prospect', () => {
  const failed = reading({ status: 'failed', score: null, fault: 'the site did not answer' })
  same(prospectFromCheck(failed), null, 'a failed check')
})

check('a check that came back with no reading does not become a prospect', () => {
  // 'done' with no score happens when PageSpeed answers with nothing usable.
  for (const score of [null, undefined, '', 'x', NaN]) {
    same(prospectFromCheck(reading({ score })), null, `a check scoring ${String(score)}`)
  }
})

check('a check from somebody on the suppression list does not become a prospect', () => {
  // api/speed-check.js sets this flag from public.suppression before opening the row.
  same(prospectFromCheck(reading({ suppressed: true })), null, 'a suppressed check')
})

check('a check with no address does not become a prospect', () => {
  for (const email of [null, undefined, '', '   ', 42]) {
    same(prospectFromCheck(reading({ email })), null, `a check addressed ${String(email)}`)
  }
})

check('a check that is nothing at all does not become a prospect', () => {
  same(prospectFromCheck(null), null, 'no check')
  same(prospectFromCheck(undefined), null, 'an absent check')
  same(prospectFromCheck({}), null, 'an empty check')
})

check('every refusal is named rather than answered with a bare no', async () => {
  // The reason is the only thing that reaches a log, so every refusal must name its rule.
  const named = [
    ['not_finished', reading({ status: 'running', score: null })],
    ['not_finished', reading({ status: 'failed', score: null })],
    ['no_reading', reading({ score: null })],
    ['suppressed', reading({ suppressed: true })],
    ['no_email', reading({ email: null })],
  ]
  for (const [reason, row] of named) {
    const { result, queries } = await bridgeOver(row)
    same(result.action, 'refused', `the action for ${reason}`)
    same(result.reason, reason, 'the reason')
    same(queries.length, 0, `a check refused as ${reason} still read the table`)
  }
})

check('the address rules refuse a check before anything is written', async () => {
  const refused = [
    ['malformed', reading({ email: 'not an address' })],
    ['role_box', reading({ email: 'noreply@example.com' })],
    ['held_domain', reading({ email: 'owner@heldplumbing.example' })],
  ]
  for (const [reason, row] of refused) {
    const { result, queries } = await bridgeOver(row)
    same(result.action, 'refused', `the action for ${reason}`)
    same(result.reason, reason, 'the reason')
    same(asked(queries, 'insert:outreach_prospects').length, 0, `${reason} still filed a row`)
  }
})

check('a site on the held list is refused however the check reached it', async () => {
  const held = reading({ site: 'https://heldplumbing.example/', host: 'heldplumbing.example' })
  const { result, queries } = await bridgeOver(held)
  same(result.action, 'refused', 'the action')
  same(result.reason, 'held_host', 'the reason')
  same(asked(queries, 'insert:outreach_prospects').length, 0, 'a held site was filed anyway')
})

check('a bridged row is an asked-for lead carrying the reading it arrived with', () => {
  const built = prospectFromCheck(reading())
  ok(built, 'a finished check built nothing')
  same(built.source, ASKED_SOURCE, 'the source')
  same(built.source, 'speed-check', 'the source, as the column holds it')
  same(built.source_ref, 'sc-1', 'the source_ref')
  same(built.stage, 'audited', 'the stage')
  same(built.place_id, null, 'the place id')
  same(built.email_source, ASKED_EMAIL_SOURCE, 'the email source')
})

check('a bridged row carries every score across unchanged', () => {
  // The audit job skips a measured row, so a lost score means a double audit or a quoted number nobody took.
  const from = reading()
  const built = prospectFromCheck(from)
  same(built.audit_score, from.score, 'the mobile score')
  same(built.accessibility_score, from.accessibility_score, 'the accessibility score')
  same(built.best_practices_score, from.best_practices_score, 'the best practices score')
  same(built.seo_score, from.seo_score, 'the SEO score')
  same(built.audit_raw, from.audit_raw, 'the report')
  same(built.audit_at, from.finished_at, 'when the reading was taken')
})

check('a reading is stamped with when it was taken rather than with the clock', () => {
  // The audit job's staleness window counts from this stamp.
  same(prospectFromCheck(reading()).audit_at, '2026-09-01T14:00:47.000Z', 'a finished check')
  same(
    prospectFromCheck(reading({ finished_at: null })).audit_at,
    '2026-09-01T14:00:00.000Z',
    'a check with no finishing stamp falls back to when it opened'
  )
})

check('a bridged row carries the address in the form every other row stores it in', () => {
  const built = prospectFromCheck(reading({ email: '  Owner@Example.com ' }))
  same(built.email, 'owner@example.com', 'the address')
})

check('a bridged row is named from the site, because a check knows no other name', () => {
  // The name column is required and a check gives no name, so it comes from the site's label.
  same(prospectFromCheck(reading()).name, 'Example', 'a label with nothing to split on')
  same(
    prospectFromCheck(reading({ site: 'https://baytown-plumbing.com/' })).name,
    'Baytown Plumbing',
    'a hyphenated label'
  )
  same(
    prospectFromCheck(reading({ site: 'https://baytown-plumbing.co.uk/' })).name,
    'Baytown Plumbing',
    'a hyphenated label under a two-part suffix'
  )
  ok(prospectFromCheck(reading()).name, 'the name column will not take an empty string')
})

check('a business nothing on the table matches is filed as a new prospect', async () => {
  const { result, queries } = await bridgeOver(reading())
  same(result.action, 'created', 'the action')
  same(result.id, 'made', 'the id of the row filed')

  const [filed] = asked(queries, 'insert:outreach_prospects')
  ok(filed, 'nothing was filed')
  same(filed.payload.source_ref, 'sc-1', 'the check the row came from')
  same(filed.payload.stage, 'audited', 'the stage it was filed at')
  same(asked(queries, 'update:outreach_prospects').length, 0, 'a new business was also updated')
})

check('a reading bridged once does not quietly become a second business on a replay', async () => {
  // A retry or overlapping run must not file a second row: that is two letters to one owner.
  const { result, queries } = await bridgeOver(reading(), { bridged: [{ id: 'p-existing' }] })
  same(result.action, 'refused', 'the action')
  same(result.reason, 'already_bridged', 'the reason')
  same(result.id, 'p-existing', 'the row it was already bridged to')
  same(asked(queries, 'insert:outreach_prospects').length, 0, 'a second business was filed')
  same(asked(queries, 'update:outreach_prospects').length, 0, 'the row it found was written to')
})

check('the replay guard reads the check id and nothing else', async () => {
  const { queries } = await bridgeOver(reading(), { bridged: [{ id: 'p-existing' }] })
  const [guard] = asked(queries, 'select:outreach_prospects')
  ok(guard, 'the replay guard never ran')
  ok(filtered(guard, 'eq', 'source_ref', 'sc-1'), 'the guard did not look the check up by its id')
  same(queries.length, 1, 'the guard answered and the bridge carried on reading anyway')
})

const stored = (over = {}) => ({
  id: 'p-1',
  email: 'owner@example.com',
  website: 'https://example.com',
  stage: 'enriched',
  contacted_at: null,
  ...over,
})

check('a business already on the table by address is linked rather than duplicated', async () => {
  const { result, queries } = await bridgeOver(reading(), { byEmail: [stored()] })
  same(result.action, 'linked', 'the action')
  same(result.id, 'p-1', 'the row it linked to')
  same(asked(queries, 'insert:outreach_prospects').length, 0, 'a second row was filed anyway')

  const writes = asked(queries, 'update:outreach_prospects')
  same(writes.length, 1, 'the number of writes')
  ok(filtered(writes[0], 'eq', 'id', 'p-1'), 'the write did not name the row it matched')
})

check('a linked row is promoted to the head of the queue as a business that asked', async () => {
  // source_ref alone would leave a map-swept row sorting as an ordinary scored row.
  const { queries } = await bridgeOver(reading(), { byEmail: [stored()] })
  const [write] = asked(queries, 'update:outreach_prospects')
  same(write.payload.source, ASKED_SOURCE, 'the source')
  same(write.payload.source_ref, 'sc-1', 'the check it came from')
  same(write.payload.audit_score, 38, 'the reading')
})

check('a listing the enricher never found an address for is given the one just typed', async () => {
  const bare = stored({ email: null, website: 'https://example.com/contact' })
  const { result, queries } = await bridgeOver(reading(), { bySite: [bare] })
  same(result.action, 'linked', 'the action')
  const [write] = asked(queries, 'update:outreach_prospects')
  same(write.payload.email, 'owner@example.com', 'the address')
  same(write.payload.email_source, ASKED_EMAIL_SOURCE, 'where the address came from')
})

check('an address already on the row is never written over', async () => {
  const held = stored({ email: 'shop@example.com' })
  const { queries } = await bridgeOver(reading(), { byEmail: [held] })
  const [write] = asked(queries, 'update:outreach_prospects')
  same(write.payload.email, undefined, 'the address on the row was replaced')
  same(write.payload.email_source, undefined, 'where the address came from was rewritten')
})

check(
  'a site match is settled on the host rather than on the substring that found it',
  async () => {
    // The site read is a loose pattern; a row that only contains the host is a different business.
    const other = stored({ id: 'p-other', email: null, website: 'https://example.org' })
    const { result, queries } = await bridgeOver(reading(), { bySite: [other] })
    same(result.action, 'created', 'a business at a different host was linked to')
    same(
      asked(queries, 'update:outreach_prospects').length,
      0,
      'a different business was written to'
    )
  }
)

check('a stranger who ran a check on a site does not take the business behind it', async () => {
  // Anyone can check anyone's site. Filling the row from a site match would send the pitch to a stranger,
  // and moving the row out of 'found' would stop the enricher from ever finding the real address.
  const plumber = stored({ email: null, stage: 'found' })
  const stranger = reading({ id: 'sc-9', email: 'stranger@example.net' })
  const { result, queries } = await bridgeOver(stranger, { bySite: [plumber] })
  same(result.action, 'linked', 'the action')

  const [write] = asked(queries, 'update:outreach_prospects')
  same(write.payload.email, undefined, "a stranger's address was written onto the business")
  same(write.payload.email_source, undefined, 'where the address came from was written')
  same(write.payload.source, undefined, 'the row was stamped as a business that asked')
  same(write.payload.source_ref, undefined, "the row was stamped with a stranger's check")
  same(write.payload.stage, undefined, 'the stage was promoted')
  ok(
    !ranksAhead({ ...plumber, ...write.payload }),
    'a stranger put a business at the head of the send queue'
  )
  same(
    asked(queries, 'insert:outreach_prospects').length,
    0,
    'a stranger was filed as a lead of their own instead'
  )
})

check('a reading somebody else asked for still counts as a reading of that site', async () => {
  // The measurement is kept, but the row must stay in front of the enricher.
  const plumber = stored({ email: null, stage: 'found' })
  const stranger = reading({ id: 'sc-9', email: 'stranger@example.net' })
  const { queries } = await bridgeOver(stranger, { bySite: [plumber] })

  const [write] = asked(queries, 'update:outreach_prospects')
  same(write.payload.audit_score, 38, 'the reading')
  same(write.payload.audit_at, '2026-09-01T14:00:47.000Z', 'when it was taken')

  const after = { ...plumber, ...write.payload }
  same(after.stage, 'found', 'the row stopped being one the enricher will read')
  same(after.email, null, 'the row stopped waiting for an address of its own')
})

check("an address at the site's own domain is the business, and fills the row", async () => {
  const owners = [
    ['the domain itself', 'owner@example.com'],
    ['a mailbox under it', 'owner@mail.example.com'],
  ]
  for (const [what, email] of owners) {
    const bare = stored({
      email: null,
      stage: 'found',
      website: 'https://www.example.com/contact',
    })
    const { queries } = await bridgeOver(reading({ email }), { bySite: [bare] })
    const [write] = asked(queries, 'update:outreach_prospects')
    same(write.payload.email, email, `an address at ${what}`)
    same(write.payload.email_source, ASKED_EMAIL_SOURCE, 'where the address came from')
    same(write.payload.stage, 'audited', 'the stage')
    ok(ranksAhead({ ...bare, ...write.payload }), `${what} did not read as a business that asked`)
  }
})

check(
  'a row already carrying the address is the business, whatever domain it sits at',
  async () => {
    // A free-mail address can't back up a site match, but it says nothing against a row already holding that address.
    const onFreeMail = stored({ email: 'plumbing@example.net' })
    const { queries } = await bridgeOver(reading({ email: 'plumbing@example.net' }), {
      byEmail: [onFreeMail],
    })
    const [write] = asked(queries, 'update:outreach_prospects')
    same(write.payload.source, ASKED_SOURCE, 'the source')
    same(write.payload.source_ref, 'sc-1', 'the check it came from')
    same(write.payload.stage, 'audited', 'the stage')
    ok(
      ranksAhead({ ...onFreeMail, ...write.payload }),
      'a business that asked was kept out of the head of the queue'
    )
  }
)

check('the address is asked about before the site, since it is the stronger match', async () => {
  const { queries } = await bridgeOver(reading(), { byEmail: [stored()] })
  const reads = asked(queries, 'select:outreach_prospects')
  same(reads.length, 2, 'the site was read even though the address answered')
  ok(filtered(reads[1], 'eq', 'email', 'owner@example.com'), 'the address read')
})

check('a business already written to does not have its stage walked backwards', async () => {
  // Moving a contacted row back to 'audited' would queue a second message.
  const contacted = stored({ stage: 'contacted', contacted_at: '2026-08-30T09:00:00.000Z' })
  const { result, queries } = await bridgeOver(reading(), { byEmail: [contacted] })
  same(result.action, 'linked', 'the action')

  const [write] = asked(queries, 'update:outreach_prospects')
  same(write.payload.stage, undefined, 'the stage of a contacted row was rewritten')
  same(write.payload.source, undefined, 'the source of a contacted row was rewritten')
  same(write.payload.source_ref, undefined, 'the source_ref of a contacted row was rewritten')
  same(write.payload.email, undefined, 'the address of a contacted row was rewritten')
  same(write.payload.audit_score, 38, 'a contacted row was not given the new reading')
})

check('only a row nothing has measured is moved forward to audited', async () => {
  for (const stage of ['found', 'enriched', 'unreachable']) {
    const { queries } = await bridgeOver(reading(), { byEmail: [stored({ stage })] })
    const [write] = asked(queries, 'update:outreach_prospects')
    same(write.payload.stage, 'audited', `a row at ${stage} was not moved to audited`)
  }
  for (const stage of ['audited', 'queued', 'replied', 'unsubscribed', 'skipped']) {
    const { queries } = await bridgeOver(reading(), { byEmail: [stored({ stage })] })
    const [write] = asked(queries, 'update:outreach_prospects')
    same(write.payload.stage, undefined, `a row at ${stage} was moved`)
  }
})

check('a database that refuses answers with a refusal rather than an exception', async () => {
  // The visitor already has the score; a throw here would show them a fault instead.
  const dead = { data: null, error: { message: 'connection refused' } }
  const plans = [
    ['the replay guard', { bridged: dead }],
    ['the address match', { byEmail: dead }],
    ['the site match', { bySite: dead }],
    ['the write', { update: dead, byEmail: rows([stored()]) }],
    ['the filing', { insert: dead }],
  ]
  for (const [what, over] of plans) {
    const { db } = stubDb({
      'select:outreach_prospects': [
        over.bridged ?? rows([]),
        over.byEmail ?? rows([]),
        over.bySite ?? rows([]),
      ],
      'update:outreach_prospects': over.update ?? rows([]),
      'insert:outreach_prospects': over.insert ?? { data: { id: 'made' }, error: null },
    })
    const result = await quietly(() => bridge(db, reading()))
    same(result.action, 'refused', `${what} threw instead of refusing`)
    same(result.reason, 'unavailable', `the reason after ${what} refused`)
  }
})

check('a client that is not a client at all is refused rather than thrown from', async () => {
  const result = await quietly(() => bridge(null, reading()))
  same(result.action, 'refused', 'the action')
  same(result.reason, 'unavailable', 'the reason')
})

check('a refusal never says which mailbox it was about', async () => {
  const { result } = await bridgeOver(reading({ email: 'noreply@example.com' }))
  for (const value of Object.values(result)) {
    ok(!String(value).includes('@'), `a refusal carried an address: ${String(value)}`)
  }
})

await finish()

console.log(`speed check bridge: ${cases.length} checks passed`)
