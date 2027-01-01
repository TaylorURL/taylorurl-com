// Runs the notifications endpoint end to end against a fake database and provider; any request to
// another host fails the run. Run: npm run check:notify-door
import { expect as check, finish } from '../../../../scripts/harness/CheckRunnerService.js'
import { SETUP, digestOf } from '../../../../scripts/mail/NotifyFixtureUtility.js'
import {
  OTHER_TENANT_SEAT,
  SEAT,
  SECOND_SEAT,
  SECRETS,
  call,
  handed,
  open,
  post,
  project,
  seat,
  stray,
  world,
} from '../../../../scripts/mail/NotifyDoorFixtureService.js'

const { CAPS } = await import('../NotifyService.js')

{
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT), seat('desk', SECOND_SEAT)],
    })
  )

  const answered = await post(SECRETS.desk, 'desk', SETUP)
  check(answered.status === 200, 'an ordinary notification did not answer 200')
  check(answered.body.delivered === 2, 'both seats were not reached')
  check(answered.body.recipients === 2, 'the seats were miscounted')
  check(answered.body.failed === 0, 'a delivery that worked reported a failure')
  check(answered.body.duplicate === false, 'a first send was reported as a duplicate')
  check(answered.body.project === 'desk', 'the answer did not name the project')
  check(answered.body.severity === 'urgent', 'the answer did not carry the severity back')
  check(
    answered.headers['cache-control'] === 'private, no-store',
    "an answer carrying a project's own record was left cacheable"
  )

  check(handed.length === 2, 'the provider was handed the wrong number of messages')
  check(
    handed.every(one => one.body.to.length === 1),
    'seats were handed over in one shared to and can see each other'
  )
  check(
    handed
      .map(one => one.body.to[0])
      .sort()
      .join() === [SEAT, SECOND_SEAT].sort().join(),
    'the message did not reach the seats on the project'
  )
  check(
    handed.every(one => one.body.from === 'Example Desk <notifications@taylorurl.com>'),
    'the message did not leave as the project'
  )
  check(
    handed.every(
      one => one.body.html.includes('#4b45d4') && one.body.html.includes('Example Desk')
    ),
    "the message did not carry the project's own identity"
  )

  const [ledger] = state.tables.notify_deliveries
  check(ledger && ledger.sent_at, 'a sent notification was not stamped sent')
  check(ledger && ledger.delivered === 2, 'the ledger did not record who was reached')
  check(ledger && ledger.provider_ids.length === 2, "the provider's own ids were discarded")
  check(ledger && ledger.error === null, 'a clean delivery recorded a fault')
  check(answered.body.id === ledger.id, 'the answer named an id the ledger does not hold')
}

{
  const state = open(
    world({
      projects: [project('desk'), project('shop')],
      recipients: [seat('desk', SEAT), seat('shop', OTHER_TENANT_SEAT)],
    })
  )

  const none = await call({ method: 'POST', slug: 'desk', body: JSON.stringify(SETUP) })
  check(none.status === 401, 'a call carrying no credential was not refused')

  const wrong = await post('nothing-like-a-secret', 'desk', SETUP)
  check(wrong.status === 401, 'an unrecognised secret was not refused')

  const unnamed = await post(SECRETS.desk, undefined, SETUP)
  check(unnamed.status === 401, 'a call naming no project was allowed')

  const other = await post(SECRETS.desk, 'shop', SETUP)
  check(other.status === 401, "a project's own secret was allowed to name another project")

  const said = new Set([none.body.error, wrong.body.error, unnamed.body.error, other.body.error])
  check(said.size === 1, 'the refusals are worded differently and say which projects exist')

  check(handed.length === 0, 'a refused call still sent a message')
  check(state.tables.notify_deliveries.length === 0, 'a refused call wrote a ledger row')
  check(
    !state.asked.some(one => one.endsWith('notify_recipients')),
    "a refused call read somebody's recipients"
  )
  check(
    !state.asked.length || state.asked.every(one => one.endsWith('notify_projects')),
    'a refused call reached past the credential check'
  )
}

{
  // Posting as a second tenant via the scheduler catches a send that reads every project's recipients.
  const state = open(
    world({
      projects: [project('desk'), project('shop')],
      recipients: [seat('desk', SEAT), seat('shop', OTHER_TENANT_SEAT)],
    })
  )

  const answered = await post(process.env.CRON_SECRET, 'shop', SETUP)
  check(answered.status === 200, 'the studio could not post for a project')
  check(answered.body.project === 'shop', 'the studio posted as the wrong project')
  check(handed.length === 1, "a project's notification reached more seats than it has")
  check(
    handed[0].body.to[0] === OTHER_TENANT_SEAT,
    "one project's notification reached another project's seat"
  )
  check(
    state.tables.notify_deliveries[0].project_id === 'project-shop',
    'the delivery was recorded against the wrong project'
  )
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))

  const first = await post(SECRETS.desk, 'desk', SETUP)
  const again = await post(SECRETS.desk, 'desk', SETUP)

  check(first.body.delivered === 1, 'the first post of a key reached nobody')
  check(again.status === 200, 'a retry of a sent key did not answer 200')
  check(again.body.duplicate === true, 'a retry of a sent key was not reported as a duplicate')
  check(again.body.delivered === 0, 'a retry of a sent key sent something')
  check(
    again.body.id === first.body.id,
    'a retry was answered with a different id, so the two read as two notifications'
  )
  check(handed.length === 1, 'a retry of a sent key was handed to the provider a second time')
  check(state.tables.notify_deliveries.length === 1, 'a retry of a sent key wrote a second row')

  // Proves the refusal above was the key, not the project being silenced.
  const next = await post(SECRETS.desk, 'desk', { ...SETUP, idempotency_key: 'signal:second' })
  check(next.body.delivered === 1, 'a second notification under its own key reached nobody')
  check(handed.length === 2, 'a second notification was not handed over')
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))

  const stated = await call({
    secret: SECRETS.desk,
    slug: 'desk',
    body: JSON.stringify(SETUP),
    headers: { 'content-length': String(CAPS.request + 1) },
  })
  check(stated.status === 413, 'a body stating a length past the ceiling was not refused')

  // No stated length: a ceiling read only from the header would let this through.
  const measured = await call({
    secret: SECRETS.desk,
    slug: 'desk',
    body: JSON.stringify({ ...SETUP, body: 'x'.repeat(CAPS.request) }),
    headers: { 'content-length': undefined },
  })
  check(measured.status === 413, 'a body past the ceiling stating no length was not refused')

  check(state.asked.length === 0, 'a body past the ceiling was read against the database')
  check(handed.length === 0, 'a body past the ceiling still sent a message')
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))

  const refused = {
    'no subject': { ...SETUP, subject: '   ' },
    'neither lines nor body': { subject: 'A setup' },
    'an unknown severity': { ...SETUP, severity: 'loud' },
    'a link that is not https': { ...SETUP, link: { url: 'http://www.example.com' } },
    'a malformed idempotency key': { ...SETUP, idempotency_key: 'not a key' },
  }
  for (const [what, body] of Object.entries(refused)) {
    const answered = await post(SECRETS.desk, 'desk', body)
    check(answered.status === 400, `${what} was accepted`)
    check(Boolean(answered.body.error), `${what} was refused without saying why`)
  }

  const notJson = await call({ secret: SECRETS.desk, slug: 'desk', body: 'not json at all' })
  check(notJson.status === 400, 'a body that is not JSON was not refused')

  check(handed.length === 0, 'a malformed notification still sent a message')
  check(state.tables.notify_deliveries.length === 0, 'a malformed notification wrote a ledger row')
}

{
  const state = open(
    world({ projects: [project('burst', { burst_limit: 3 })], recipients: [seat('burst', SEAT)] })
  )

  for (let at = 0; at < 3; at += 1) {
    const allowed = await post(SECRETS.burst, 'burst', { ...SETUP, idempotency_key: `burst:${at}` })
    check(allowed.status === 200, `a notification inside the burst was refused at ${at}`)
  }
  const refused = await post(SECRETS.burst, 'burst', { ...SETUP, idempotency_key: 'burst:over' })
  check(refused.status === 429, 'the burst ceiling did not hold')
  check(refused.headers['retry-after'] === '600', 'the burst ceiling did not say how long to wait')
  check(handed.length === 3, 'a notification past the burst ceiling was still sent')
  check(state.tables.notify_deliveries.length === 3, 'a refused notification wrote a ledger row')
}

{
  // The daily ceiling is counted in the table, so it holds across instances.
  const day = new Date().toISOString()
  const state = open(
    world({
      projects: [project('capped', { daily_limit: 2 })],
      recipients: [seat('capped', SEAT)],
      deliveries: [0, 1].map(at => ({
        id: `already-${at}`,
        project_id: 'project-capped',
        idempotency_key: `already:${at}`,
        severity: 'info',
        subject: 'Already sent',
        sent_at: day,
        created_at: day,
        claimed_at: day,
      })),
    })
  )

  const refused = await post(SECRETS.capped, 'capped', SETUP)
  check(refused.status === 429, 'the daily ceiling did not hold')
  check(
    refused.headers['retry-after'] === '86400',
    'the daily ceiling did not say how long to wait'
  )
  check(handed.length === 0, 'a notification past the daily ceiling was still sent')
  check(state.tables.notify_deliveries.length === 2, 'a refused notification wrote a ledger row')
}

{
  // The window must refuse before the database is asked, or a keyless caller drives one lookup for every request.
  const state = open(world({ projects: [project('desk')] }))
  const flood = '203.0.113.7'

  let refused = null
  for (let at = 0; at < 700 && !refused; at += 1) {
    const answered = await call({ method: 'POST', body: '{}', address: flood })
    if (answered.status === 429) refused = answered
    else if (answered.status !== 401) {
      check(false, `an anonymous call answered ${answered.status} rather than 401`)
      break
    }
  }
  check(Boolean(refused), 'an address with no credential was never throttled')
  check(
    refused && refused.headers['retry-after'] === '600',
    'the door did not say how long to wait'
  )
  check(state.asked.length === 0, 'an anonymous flood was read against the database')
}

{
  // The caller controls `X-Forwarded-For`, so the window must key on the platform's own header instead.
  const state = open(world({ projects: [project('desk')] }))

  let refused = null
  for (let at = 0; at < 700 && !refused; at += 1) {
    const answered = await call({
      method: 'POST',
      body: '{}',
      address: `198.51.100.${at % 256}`,
      headers: { 'x-vercel-forwarded-for': '203.0.113.9' },
    })
    if (answered.status === 429) refused = answered
    else if (answered.status !== 401) {
      check(false, `a rotating anonymous call answered ${answered.status} rather than 401`)
      break
    }
  }
  check(Boolean(refused), 'rotating a forwarded-for header bought an unmetered allowance')
  check(state.asked.length === 0, 'a rotating anonymous flood was read against the database')
}

// Awaited in place: every case shares one stand-in provider, so two running at once would mix messages.
await import('./NotifyService.Door.Claims.test.js')

{
  const state = open(
    world({ projects: [project('paused', { active: false })], recipients: [seat('paused', SEAT)] })
  )

  const refused = await post(SECRETS.paused, 'paused', SETUP)
  check(refused.status === 403, 'a project that is not sending was allowed to send')
  check(handed.length === 0, 'a project that is not sending still sent a message')
  check(state.tables.notify_deliveries.length === 0, 'a refused project wrote a ledger row')

  const record = await call({ method: 'GET', secret: SECRETS.paused, slug: 'paused' })
  check(record.status === 200, 'a paused project could not read its own record')
  check(record.body.active === false, 'a paused project was told it was sending')
}

{
  const day = new Date().toISOString()
  open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT), seat('desk', SECOND_SEAT, { active: false })],
      deliveries: [
        {
          id: 'earlier',
          project_id: 'project-desk',
          idempotency_key: 'earlier',
          severity: 'info',
          subject: 'Earlier',
          sent_at: day,
          created_at: day,
          claimed_at: day,
        },
      ],
    })
  )

  const record = await call({ method: 'GET', secret: SECRETS.desk, slug: 'desk' })
  check(record.status === 200, 'a project could not read its own record')
  check(record.body.project === 'desk', 'the record did not name the project')
  check(record.body.active === true, 'the record did not say whether the project is sending')
  check(record.body.recipients === 1, 'the record counted a paused seat as a seat')
  check(record.body.sent_24h === 1, "the record did not say what the day's ceiling has counted")
  check(
    record.body.from === 'Example Desk <notifications@taylorurl.com>',
    'the record hid the sender'
  )
  check(handed.length === 0, 'proving a credential sent a message')

  // Counts only: the credential belongs to a machine and must not read contact details.
  const said = JSON.stringify(record.body)
  check(!said.includes('@taylorurl.com"'), 'a record handed out an address')
  check(!said.includes(SEAT), "a record handed out a client's own seat")
  check(!said.includes(digestOf(SECRETS.desk)), 'a record handed back the credential digest')

  const other = await call({ method: 'GET', secret: SECRETS.desk, slug: 'shop' })
  check(other.status === 401, "a project read another project's record")
}

{
  open(world({ projects: [project('desk')] }))

  const wrongMethod = await call({ method: 'DELETE', secret: SECRETS.desk, slug: 'desk' })
  check(wrongMethod.status === 405, 'a method the endpoint does not take was not refused')
  check(wrongMethod.headers.allow === 'GET, POST', 'a 405 did not name the methods it takes')
  check(
    wrongMethod.headers['cache-control'] === 'private, no-store',
    'a refusal was left cacheable'
  )
}

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))
  state.missing = ['notify_projects', 'notify_recipients', 'notify_deliveries']

  const answered = await post(SECRETS.desk, 'desk', SETUP)
  check(answered.status === 503, 'a deployment whose tables are missing did not say so')
  check(handed.length === 0, 'a deployment with no tables still sent a message')
}

check(stray.length === 0, `something was asked of ${stray.join(', ')}`)

await finish()

console.log(
  'notify-door: the endpoint answers a good post by reaching every seat on the project one ' +
    'handover at a time, refuses a missing, unknown or borrowed credential in one sentence ' +
    'without reading a recipient, sends a repeated key once, refuses a body past the ceiling ' +
    'before it reads one, holds the burst, the day and the door itself and says how long each ' +
    'waits, reports a transport failure as a failure and leaves the key retryable, reports a ' +
    'partial delivery as partial, keeps a post that reached nobody retakeable so seeding the ' +
    'seat sends it, takes back a claim nobody was left to finish while leaving one in flight ' +
    'alone, and answers a credential check with counts rather than addresses'
)
