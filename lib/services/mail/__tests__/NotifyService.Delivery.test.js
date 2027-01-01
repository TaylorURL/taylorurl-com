// What one delivery sends, records and refuses, against a fake database and provider.
// NotifyService.test.js runs these and reports them.
import { deliver, resolve } from '../../../../api/notify.js'
import { expect as check, quietly } from '../../../../scripts/harness/CheckRunnerService.js'
import {
  DESK,
  DESK_SECRET,
  SHOP,
  freshState,
  stubDb,
} from '../../../../scripts/mail/NotifyDBFixtureUtility.js'
import { SETUP } from '../../../../scripts/mail/NotifyFixtureUtility.js'
import {
  answerSends,
  forget,
  handed,
  refuseSends,
} from '../../../../scripts/mail/NotifyProviderFixtureUtility.js'
import { URGENT_HEADERS } from '../NoticeService.js'
import { SEVERITIES, readNotification, recipientsFor } from '../NotifyService.js'

answerSends()

/** Runs one delivery with the log quiet, since several of these are failures. */
async function run(db, project, body) {
  const read = readNotification(body, project)
  if (read.error) throw new Error(read.error)
  return quietly(() => deliver(db, project, read.notification))
}

/* One notification, sent once. */
{
  const state = freshState()
  const db = stubDb(state)
  forget()

  const first = await run(db, DESK, SETUP)
  check(first.status === 200, 'an ordinary notification did not answer 200')
  check(first.body.delivered === 1 && first.body.recipients === 1, 'the delivery was miscounted')
  check(first.body.duplicate === false, 'a first send was reported as a duplicate')
  check(handed.length === 1, 'the provider was handed the wrong number of messages')
  check(
    Array.isArray(handed[0].body.to) && handed[0].body.to.length === 1,
    'recipients were handed over in one shared to and can see each other'
  )
  check(
    handed[0].body.from === 'Example Desk <notifications@taylorurl.com>',
    'the message did not leave as the project'
  )
  check(state.tables.notify_deliveries[0].sent_at, 'a sent notification was not stamped sent')
  check(
    state.tables.notify_deliveries[0].provider_ids.length === 1,
    "the provider's own id was discarded"
  )

  /* The same key again reaches nobody. */
  const again = await run(db, DESK, SETUP)
  check(again.status === 200, 'a retry of a sent key did not answer 200')
  check(again.body.duplicate === true, 'a retry of a sent key was not reported as a duplicate')
  check(
    again.body.id === first.body.id,
    'a retry of a sent key was answered with a different id, so the two reads as two notifications'
  )
  check(again.body.delivered === 0, 'a retry of a sent key sent something')
  check(handed.length === 1, 'a retry of a sent key was handed to the provider a second time')
  check(state.tables.notify_deliveries.length === 1, 'a retry of a sent key wrote a second row')
}

/* A run whose sends all fail answers 502 and leaves the claim retakeable. */
{
  const state = freshState()
  const db = stubDb(state)
  forget()
  refuseSends(true)

  const failed = await run(db, DESK, SETUP)
  check(failed.status === 502, 'a run that reached nobody did not answer 502')
  check(failed.body.error, 'a failed run said nothing about it')
  const row = state.tables.notify_deliveries[0]
  check(row.failed_at && !row.sent_at, 'a failed run did not mark its claim failed')
  check(row.error, 'a failed run kept no reason')

  refuseSends(false)
  const retried = await run(db, DESK, SETUP)
  check(retried.status === 200, 'the same key could not be retried after a failure')
  check(retried.body.delivered === 1, 'a retried notification reached nobody')
  check(state.tables.notify_deliveries.length === 1, 'a retry wrote a second ledger row')
  check(state.tables.notify_deliveries[0].sent_at, 'a retaken claim was not stamped sent')
}

/* A suppressed address is reached by nothing. Reaching nobody is stored as a failure, so later posts of the
 * same key are retried rather than answered `duplicate`, and the post after suppression is lifted goes. */
{
  const state = freshState()
  state.tables.suppression.push({ email: 'TRENTON@taylorurl.com', reason: 'unsubscribed' })
  const db = stubDb(state)
  forget()

  const dropped = await run(db, DESK, SETUP)
  check(dropped.status === 200, 'a run with nobody left to reach did not answer 200')
  check(dropped.body.recipients === 0, 'a suppressed address was still counted as a recipient')
  check(dropped.body.delivered === 0, 'a suppressed address was mailed')
  check(dropped.body.reason, 'a run that reached nobody did not say so')
  check(handed.length === 0, 'the provider was handed a suppressed address')
  const nobody = state.tables.notify_deliveries[0]
  check(!nobody.sent_at, 'a run reaching nobody was stamped as sent')
  check(nobody.failed_at, 'a run reaching nobody was left claimed forever')
  check(nobody.error, 'a run reaching nobody kept no reason')

  const again = await run(db, DESK, SETUP)
  check(again.body.duplicate !== true, 'a second post of a key that reached nobody was called sent')
  check(again.body.delivered === 0, 'a suppressed address was mailed on the second post')
  check(again.body.reason, 'a second post of a key that reached nobody stopped saying so')
  check(handed.length === 0, 'the provider was handed a suppressed address on the second post')
  check(state.tables.notify_deliveries.length === 1, 'a second post wrote a second ledger row')

  state.tables.suppression.length = 0
  const reached = await run(db, DESK, SETUP)
  check(reached.body.delivered === 1, 'lifting a suppression did not let the held key go out')
  check(handed.length === 1, 'lifting a suppression did not reach the provider')
  check(state.tables.notify_deliveries.length === 1, 'the delivered key wrote a second ledger row')
  check(state.tables.notify_deliveries[0].sent_at, 'a delivered key was not stamped sent')
}

/* A seat standing above the severity is not woken by a quiet notification. */
{
  const state = freshState()
  state.tables.notify_recipients[0].min_severity = 'urgent'
  const db = stubDb(state)
  forget()

  const quiet = await run(db, DESK, { ...SETUP, severity: 'info', idempotency_key: 'quiet:1' })
  check(quiet.body.recipients === 0, 'a seat taking urgent alone was woken by a notice')
  check(handed.length === 0, 'a notice reached a seat that asked for urgent alone')

  const loud = await run(db, DESK, { ...SETUP, severity: 'urgent', idempotency_key: 'loud:1' })
  check(loud.body.delivered === 1, 'an urgent notification did not reach the seat waiting for one')
}

/* A paused seat is nobody. */
{
  const state = freshState()
  state.tables.notify_recipients[0].active = false
  const db = stubDb(state)
  forget()
  const paused = await run(db, DESK, SETUP)
  check(paused.body.recipients === 0, 'a paused seat was still mailed')
  check(handed.length === 0, 'the provider was handed a paused seat')
}

/* One project's recipients are never another project's. */
{
  const state = freshState()
  const db = stubDb(state)
  const held = await recipientsFor(db, SHOP, 'urgent')
  check(held.length === 0, "a project read another project's recipients")
}

/* The day's ceiling holds, and says how long for. */
{
  const state = freshState()
  const now = new Date().toISOString()
  for (let at = 0; at < 120; at += 1) {
    state.tables.notify_deliveries.push({
      id: `old-${at}`,
      project_id: DESK.id,
      idempotency_key: `old-${at}`,
      created_at: now,
    })
  }
  const db = stubDb(state)
  forget()
  const refused = await run(db, DESK, SETUP)
  check(refused.status === 429, 'the daily ceiling did not hold')
  check(refused.retryAfter === 86400, 'the daily ceiling did not say how long to wait')
  check(handed.length === 0, 'a notification past the daily ceiling was still sent')
  check(state.tables.notify_deliveries.length === 120, 'a refused notification wrote a ledger row')
}

/* Only urgent rings a phone. */
{
  for (const severity of SEVERITIES) {
    const state = freshState()
    const db = stubDb(state)
    forget()
    await run(db, DESK, { ...SETUP, severity, idempotency_key: `by-severity:${severity}` })
    const carried = handed[0].body.headers
    if (severity === 'urgent') {
      check(
        carried && carried.Importance === URGENT_HEADERS.Importance,
        'an urgent notification did not carry the urgent headers'
      )
    } else {
      check(!carried, `a ${severity} notification was marked urgent`)
    }
  }
}

/* A deployment ahead of its database says so rather than pretending. */
{
  const state = freshState()
  state.missing = ['notify_projects', 'notify_recipients', 'notify_deliveries']
  const db = stubDb(state)
  let refusal = null
  try {
    await resolve(db, `Bearer ${DESK_SECRET}`, 'desk')
  } catch (cause) {
    refusal = cause
  }
  check(refusal && refusal.code === '42P01', 'a missing table was swallowed rather than raised')
}
