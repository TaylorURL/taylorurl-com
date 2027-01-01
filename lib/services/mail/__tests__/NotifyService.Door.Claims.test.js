// What a claimed key holds after a send fails, reaches nobody, reaches some, dies or is still running.
// NotifyService.Door.test.js runs these and reports them.
import { expect as check } from '../../../../scripts/harness/CheckRunnerService.js'
import { SETUP } from '../../../../scripts/mail/NotifyFixtureUtility.js'
import {
  SEAT,
  SECOND_SEAT,
  SECRETS,
  handed,
  open,
  post,
  project,
  refuse,
  seat,
  world,
} from '../../../../scripts/mail/NotifyDoorFixtureService.js'

{
  const state = open(world({ projects: [project('desk')], recipients: [seat('desk', SEAT)] }))
  refuse([SEAT])

  const failed = await post(SECRETS.desk, 'desk', SETUP)
  check(failed.status === 502, 'a run that reached nobody did not answer 502')
  check(Boolean(failed.body.error), 'a failed run said nothing about it')
  check(failed.body.delivered === undefined, 'a failed run reported a delivery')

  const [ledger] = state.tables.notify_deliveries
  check(ledger.failed_at && !ledger.sent_at, 'a failed run did not mark its claim failed')
  check(Boolean(ledger.error), 'a failed run kept no reason')

  // The claim keeps the failure instead of being deleted, so the same key can be retried.
  refuse([])
  const retried = await post(SECRETS.desk, 'desk', SETUP)
  check(retried.status === 200, 'the same key could not be retried after a failure')
  check(retried.body.delivered === 1, 'a retried notification reached nobody')
  check(state.tables.notify_deliveries.length === 1, 'a retry wrote a second ledger row')
  check(state.tables.notify_deliveries[0].sent_at, 'a retaken claim was not stamped sent')
}

{
  // Every new project starts with no seats. Reaching nobody must be a failure, or a retry reads `duplicate`, which means delivered.
  const state = open(world({ projects: [project('desk')], recipients: [] }))

  const first = await post(SECRETS.desk, 'desk', SETUP)
  check(first.status === 200, 'a post with nobody to reach did not answer 200')
  check(first.body.delivered === 0, 'a post with nobody to reach claimed a delivery')
  check(Boolean(first.body.reason), 'a post with nobody to reach did not say so')
  check(handed.length === 0, 'a post with nobody to reach still handed something over')

  const [ledger] = state.tables.notify_deliveries
  check(!ledger.sent_at, 'a post reaching nobody was stamped sent')
  check(Boolean(ledger.failed_at && ledger.error), 'a post reaching nobody kept no failure')

  const again = await post(SECRETS.desk, 'desk', SETUP)
  check(again.body.duplicate !== true, 'a second post reaching nobody was answered as delivered')
  check(again.body.delivered === 0, 'a second post reaching nobody claimed a delivery')
  check(Boolean(again.body.reason), 'a second post reaching nobody stopped saying so')
  check(handed.length === 0, 'a second post reaching nobody handed something over')

  state.tables.notify_recipients.push(seat('desk', SEAT))
  const seeded = await post(SECRETS.desk, 'desk', SETUP)
  check(seeded.body.delivered === 1, 'seeding a seat did not let the held key go out')
  check(handed.length === 1, 'seeding a seat did not reach the provider')
  check(
    state.tables.notify_deliveries.length === 1,
    'three posts of one key wrote more than one row'
  )
  check(
    state.tables.notify_deliveries[0].sent_at,
    'the post that reached somebody was not stamped sent'
  )
}

{
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT), seat('desk', SECOND_SEAT)],
    })
  )
  refuse([SECOND_SEAT])

  const partial = await post(SECRETS.desk, 'desk', SETUP)
  check(partial.status === 200, 'a partial delivery did not answer 200')
  check(partial.body.delivered === 1, 'a partial delivery did not report who was reached')
  check(partial.body.failed === 1, 'a partial delivery did not report the address that was not')
  check(partial.body.recipients === 2, 'a partial delivery miscounted the seats')

  const [ledger] = state.tables.notify_deliveries
  check(ledger.sent_at && !ledger.failed_at, 'a partial delivery was recorded as a failure')
  check(Boolean(ledger.error), 'a partial delivery kept no reason for the half that failed')
}

{
  // A run that died mid-send leaves a claim like one in flight; without a time limit every retry reads `duplicate`.
  const abandoned = new Date(Date.now() - 10 * 60 * 1000).toISOString()
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT)],
      deliveries: [
        {
          id: 'orphan',
          project_id: 'project-desk',
          idempotency_key: SETUP.idempotency_key,
          severity: 'urgent',
          subject: SETUP.subject,
          recipients: 1,
          delivered: 0,
          provider_ids: [],
          sent_at: null,
          failed_at: null,
          error: null,
          claimed_at: abandoned,
          created_at: abandoned,
        },
      ],
    })
  )

  const retaken = await post(SECRETS.desk, 'desk', SETUP)
  check(retaken.status === 200, 'a claim nobody finished could not be taken back')
  check(retaken.body.duplicate === false, 'a claim nobody finished was answered as a duplicate')
  check(retaken.body.delivered === 1, 'a claim nobody finished reached nobody on the retry')
  check(state.tables.notify_deliveries.length === 1, 'taking a claim back wrote a second row')
  check(state.tables.notify_deliveries[0].sent_at, 'a retaken claim was not stamped sent')
}

{
  const state = open(
    world({
      projects: [project('desk')],
      recipients: [seat('desk', SEAT)],
      deliveries: [
        {
          id: 'in-flight',
          project_id: 'project-desk',
          idempotency_key: SETUP.idempotency_key,
          severity: 'urgent',
          subject: SETUP.subject,
          recipients: 1,
          sent_at: null,
          failed_at: null,
          claimed_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        },
      ],
    })
  )

  const held = await post(SECRETS.desk, 'desk', SETUP)
  check(held.body.duplicate === true, 'a send in flight was taken off the run holding it')
  check(handed.length === 0, 'a send in flight was sent a second time alongside it')
  check(state.tables.notify_deliveries.length === 1, 'a send in flight wrote a second row')
}
