/**
 * Walks every branch of the daily cap ramp. A wrong step can burn the sending
 * address for good, so the refusals matter most.
 *   npm run check:outreach-ramp
 */
import { BOUNCE_ROLLS_BACK_OVER, BOUNCE_STEPS_UNDER, RAMP_MIN_SENDS } from '../SendLimitUtility.js'
import { decide, RAMP_CEILING, stepTo } from '../RampUtility.js'
import { BOUNCE_DAYS } from '../../../../services/outreach/sending/BounceService.js'
import { DELIVERS_A_DAY, localDay } from '../ScheduleUtility.js'
import { fail, finish, is as expect } from '../../../../../scripts/harness/checks.js'

// Nothing limits a hand-set cap, so this is just well past what a day can send.
const SWEEP_TO = DELIVERS_A_DAY * 4

const NOW = new Date('2026-08-28T12:00:00Z')
const DAY_MS = 24 * 60 * 60 * 1000

const dayBack = back => localDay(new Date(NOW.getTime() - back * DAY_MS)).date

/**
 * Today gets its own row so a case can check that today is ignored.
 *
 * @param {{sent: number, bounced: number, today?: number}} totals
 */
function record({ sent, bounced, today = 0 }) {
  const closed = BOUNCE_DAYS - 1
  const days = []
  for (let back = closed; back >= 1; back -= 1) {
    const place = closed - back
    const share = Math.floor(sent / closed) + (place < sent % closed ? 1 : 0)
    const hit = Math.floor(bounced / closed) + (place < bounced % closed ? 1 : 0)
    days.push({ date: dayBack(back), sent: share, bounced: hit })
  }
  days.push({ date: dayBack(0), sent: today, bounced: 0 })
  return { days, window_days: BOUNCE_DAYS }
}

function state(over = {}) {
  return {
    cap: 12,
    floor: 12,
    steppedOn: null,
    haltedAt: null,
    sending: true,
    enabled: true,
    now: NOW,
    ...over,
  }
}

// Steps by a share of the cap, not a fixed number, so the pace is the same at any level.
{
  const clean = record({ sent: 200, bounced: 1 })
  const at = decide({ ...state({ cap: 12, floor: 12 }), record: clean })
  expect('clean 0.5% steps', at.action, 'step')
  expect('clean 0.5% steps to 15', at.cap, 15)
  expect('a step records the level it left as proved', at.floor, 12)

  const higher = decide({ ...state({ cap: 16, floor: 12 }), record: clean })
  expect('the step grows with the cap', higher.cap - 16 > at.cap - 12, true)
}

for (const rate of [BOUNCE_STEPS_UNDER, 3, BOUNCE_ROLLS_BACK_OVER]) {
  const at = decide({
    ...state(),
    record: record({ sent: 1000, bounced: Math.round((rate / 100) * 1000) }),
  })
  expect(`${rate}% holds`, at.action, 'hold')
  expect(`${rate}% leaves the cap alone`, at.cap, 12)
  expect(`${rate}% does not halt`, at.halt, false)
}

{
  const bad = record({ sent: 200, bounced: 20 })
  const at = decide({ ...state({ cap: 19, floor: 15 }), record: bad })
  expect('10% rolls back', at.action, 'roll-back')
  expect('10% rolls back to the proved level', at.cap, 15)
  expect('10% halts the climb', at.halt, true)

  // The halt is what stops it climbing again tomorrow.
  const after = decide({
    ...state({ cap: 15, floor: 15, haltedAt: '2026-08-28T12:00:00.000Z' }),
    record: record({ sent: 200, bounced: 0 }),
  })
  expect('a halted ramp holds on a clean window', after.action, 'hold')
  expect('a halted ramp leaves the cap alone', after.cap, 15)

  // A cap lowered by hand is never raised by a rollback.
  const under = decide({ ...state({ cap: 8, floor: 15 }), record: bad })
  expect('a rollback never raises the cap', under.cap, 8)
  expect('a rollback below the floor still halts', under.halt, true)
}

// Zero bounces over too few sends proves nothing, so no step.
for (const sent of [0, 13, RAMP_MIN_SENDS - 1]) {
  const at = decide({ ...state(), record: record({ sent, bounced: 0 }) })
  expect(`${sent} clean sends does not step`, at.action, 'hold')
  expect(`${sent} clean sends leaves the cap alone`, at.cap, 12)
}
{
  const at = decide({ ...state(), record: record({ sent: RAMP_MIN_SENDS, bounced: 0 }) })
  expect(`${RAMP_MIN_SENDS} clean sends steps`, at.action, 'step')
}

{
  const at = decide({ ...state({ cap: 15, floor: 12 }), record: record({ sent: 10, bounced: 1 }) })
  expect('a breach on thin data still rolls back', at.action, 'roll-back')
  expect('a breach on thin data returns to the floor', at.cap, 12)
}

// A manual run at noon must decide the same as the scheduled one before dawn.
{
  const partial = record({ sent: 0, bounced: 0, today: 200 })
  const at = decide({ ...state(), record: partial })
  expect("today's sending is not evidence", at.action, 'hold')
  expect('today is left out of the count', at.reading.sent, 0)
}

{
  const clean = record({ sent: 200, bounced: 0 })
  const at = decide({ ...state({ steppedOn: dayBack(0) }), record: clean })
  expect('a second step today is refused', at.action, 'hold')
  const tomorrow = decide({ ...state({ steppedOn: dayBack(1) }), record: clean })
  expect('a step yesterday does not block today', tomorrow.action, 'step')
}

// The ramp must reach the ceiling exactly, and must never raise a cap set above it by hand.
{
  const clean = record({ sent: 500, bounced: 0 })
  for (let cap = 0; cap <= SWEEP_TO; cap += 1) {
    const next = stepTo(cap)
    if (next > RAMP_CEILING) {
      fail(`cap ${cap} steps to ${next}, past the ${RAMP_CEILING} ceiling`)
    }
    const at = decide({ ...state({ cap, floor: cap }), record: clean })
    if (at.cap > cap && at.cap > RAMP_CEILING) {
      fail(`a clean window raised cap ${cap} to ${at.cap}, past the ceiling`)
    }
    if (cap >= RAMP_CEILING && (at.action !== 'hold' || at.cap !== cap)) {
      fail(`cap ${cap} is at or past the ceiling and did not hold where it was`)
    }
  }

  let cap = 1
  let steps = 0
  while (cap < RAMP_CEILING && steps < 100) {
    cap = stepTo(cap)
    steps += 1
  }
  expect('the ramp reaches its ceiling', cap, RAMP_CEILING)
}

for (const shut of [{ enabled: false }, { sending: false }]) {
  const at = decide({ ...state(shut), record: record({ sent: 500, bounced: 0 }) })
  expect(`${Object.keys(shut)[0]} false holds`, at.action, 'hold')
  expect(`${Object.keys(shut)[0]} false leaves the cap alone`, at.cap, 12)
}

// Nothing sends on Sunday, so a Sunday step would let Monday step again on no new evidence.
{
  const clean = record({ sent: 500, bounced: 0 })
  const sunday = decide({ ...state({ now: new Date('2026-08-30T12:00:00Z') }), record: clean })
  expect('a Sunday holds', sunday.action, 'hold')
  expect('a Sunday leaves the cap alone', sunday.cap, 12)

  const monday = decide({ ...state({ now: new Date('2026-08-31T12:00:00Z') }), record: clean })
  expect('the Monday after steps', monday.action, 'step')
}

// The note is the only record of a hold.
{
  const cases = [
    state(),
    state({ enabled: false }),
    state({ haltedAt: NOW.toISOString() }),
    state({ cap: RAMP_CEILING }),
  ]
  for (const each of cases) {
    const at = decide({ ...each, record: record({ sent: 200, bounced: 0 }) })
    if (!at.note || at.note.length < 20) {
      fail(`a ${at.action} came back with no note`)
    }
    if (at.reading.sent === undefined || at.reading.cap_before === undefined) {
      fail(`a ${at.action} came back with no reading`)
    }
  }
}

await finish()
console.log(
  `the ramp steps under ${BOUNCE_STEPS_UNDER}%, holds to ${BOUNCE_ROLLS_BACK_OVER}%, rolls back\n` +
    `  over it, refuses a window under ${RAMP_MIN_SENDS} sends, ignores today and holds through\n` +
    `  a Sunday, steps once a day, and cannot pass ${RAMP_CEILING} on its own or raise a cap\n` +
    `  set by hand anywhere up to ${SWEEP_TO}`
)
