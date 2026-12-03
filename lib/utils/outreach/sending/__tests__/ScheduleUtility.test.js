/**
 * Simulates a day of send runs at the real cron cadence, on both sides of the
 * daylight saving change, and checks every cap up to the day's limit sends in
 * full. A short day reports no error, so only counting catches it.
 *   npm run check:send-schedule
 */
import { DELIVERS_A_DAY, dueBy, reachesMore, sendsOn } from '../ScheduleUtility.js'
import { SEND_PER_RUN_MAX } from '../SendLimitUtility.js'
import { sendWindow } from '../../../../services/outreach/sending/QueueService.js'
import { spacingFor } from '../../../../../api/outreach/send.js'
import { fail, finish } from '../../../../../scripts/harness/checks.js'

// One run's worth below what the runs can carry, because the tail holds back the last run.
const FILLS = DELIVERS_A_DAY - SEND_PER_RUN_MAX

// Must match the cron cadence, since a slot is only reached by a run at or after it.
const TICK_MINUTES = 10

// The window is local time and the cron is UTC, so they differ by an hour half the year.
// Saturday sends a full cap and Sunday none.
const DENSE_TO = 60
const STRIDE = 29
const CAPS = [
  ...Array.from({ length: DENSE_TO }, (_, index) => index + 1),
  ...Array.from(
    { length: Math.floor((FILLS - DENSE_TO) / STRIDE) },
    (_, index) => DENSE_TO + STRIDE * (index + 1)
  ),
  FILLS,
]

const DAYS = [
  { label: 'CDT', date: [2026, 8, 28] },
  { label: 'CST', date: [2026, 12, 15] },
  { label: 'CDT Sat', date: [2026, 8, 29] },
  { label: 'CST Sun', date: [2026, 12, 13] },
]

function walk(cap, [year, month, day]) {
  let sent = 0
  for (let minute = 0; minute < 24 * 60; minute += TICK_MINUTES) {
    const now = new Date(Date.UTC(year, month - 1, day, Math.floor(minute / 60), minute % 60))
    if (!sendWindow(now).open) continue
    const owed = Math.max(Math.min(cap, dueBy(cap, now)) - sent, 0)
    sent += Math.min(owed, SEND_PER_RUN_MAX)
  }
  return sent
}

for (const { label, date } of DAYS) {
  const open = sendsOn(new Date(Date.UTC(date[0], date[1] - 1, date[2], 18)))
  for (const cap of CAPS) {
    const sent = walk(cap, date)
    const wanted = open ? cap : 0
    if (sent !== wanted) {
      fail(`${label} cap ${cap}: delivered ${sent}, wanted ${wanted}`)
    }
  }

  // A cap above what the runs can carry must stop at the ceiling, not burst past it.
  if (!open) continue
  for (const cap of [FILLS + 1, FILLS * 2, FILLS * 10]) {
    const sent = walk(cap, date)
    if (sent > DELIVERS_A_DAY) {
      fail(`${label} cap ${cap}: delivered ${sent}, past the ${DELIVERS_A_DAY} a day holds`)
    }
    if (sent < FILLS) {
      fail(`${label} cap ${cap}: delivered ${sent}, under the ${FILLS} a full day lands`)
    }
  }
}

/** The same walk with the cap changed partway through the day. */
function walkMoved(from, to, [year, month, day], movedAt) {
  let sent = 0
  let cap = from
  for (let minute = 0; minute < 24 * 60; minute += TICK_MINUTES) {
    const now = new Date(Date.UTC(year, month - 1, day, Math.floor(minute / 60), minute % 60))
    if (minute === movedAt) cap = to
    if (!sendWindow(now).open) continue
    const owed = Math.max(Math.min(cap, dueBy(cap, now)) - sent, 0)
    sent += Math.min(owed, SEND_PER_RUN_MAX)
  }
  return sent
}

// UTC minutes: 15:00 Texas time in summer.
const MOVED_AT = 20 * 60
const MOVE_DAY = [2026, 8, 31]

const raised = walkMoved(20, 40, MOVE_DAY, MOVED_AT)
if (raised <= 20 || raised > 40) {
  fail(
    `cap raised 20 to 40 mid-afternoon: delivered ${raised}, wanted more than 20 and no more\n` +
      '  than 40 - check the walk still models the send job'
  )
}

const far = walkMoved(20, FILLS * 4, MOVE_DAY, MOVED_AT)
if (far > DELIVERS_A_DAY) {
  fail(`cap raised 20 to ${FILLS * 4} mid-afternoon: delivered ${far}, past what a day holds`)
}

const lowered = walkMoved(40, 12, MOVE_DAY, MOVED_AT)
if (lowered < 12) {
  fail(`cap lowered 40 to 12 mid-afternoon: delivered ${lowered}, under the 12 asked for`)
}

for (let minute = 13 * 60; minute <= 22 * 60; minute += 1) {
  const now = new Date(Date.UTC(MOVE_DAY[0], MOVE_DAY[1] - 1, MOVE_DAY[2], 0, minute))
  if (!reachesMore(now)) continue
  const next = Math.ceil(minute / TICK_MINUTES) * TICK_MINUTES
  const run = new Date(Date.UTC(MOVE_DAY[0], MOVE_DAY[1] - 1, MOVE_DAY[2], 0, next))
  if (!sendWindow(run).open) {
    fail(`reachesMore is true at ${minute} UTC minutes with no run left inside the window`)
    break
  }
}

const sunday = new Date(Date.UTC(2026, 11, 13, 18))
if (reachesMore(sunday)) {
  fail('reachesMore is true on a Sunday, when the day delivers nothing at all')
}

const SPAN_MS = 200_000
const DELIVERY_MS = 4_000
for (let count = 1; count <= SEND_PER_RUN_MAX; count += 1) {
  const spacing = spacingFor(count)
  if (spacing < 3_000 || spacing > 20_000) {
    fail(`a run of ${count} is spaced ${spacing}ms apart, outside 3000 to 20000`)
  }
  if (count > 1 && count * (spacing + DELIVERY_MS) > SPAN_MS) {
    fail(`a run of ${count} spaced ${spacing}ms apart takes past the ${SPAN_MS}ms it is given`)
  }
}
if (spacingFor(5) !== 20_000) {
  fail(`a run of 5 is spaced ${spacingFor(5)}ms apart, closer than the 20000 a light run keeps`)
}

await finish()
console.log(
  `every cap from 1 to ${DENSE_TO}, and every ${STRIDE}th to ${FILLS}, delivers in full at up to\n` +
    `  ${SEND_PER_RUN_MAX} a run, on both sides\n` +
    '  of the clock change and on a Saturday, and a Sunday delivers nothing at all; a cap\n' +
    `  above it ends the day at ${FILLS} rather than running past ${DELIVERS_A_DAY}; a cap\n` +
    '  moved mid-afternoon lands on the same day in either direction without a run carrying\n' +
    `  more than ${SEND_PER_RUN_MAX}, and the reach ends inside the window`
)
