// The one trailing hard-bounce rate: RampUtility sets the cap on it and outreach-admin shows it, so they must agree.
// A bounce counts on the day its message went out. Gmail SMTP gives no spam complaints, so none are counted here.

import { readAll } from '../../db/RowService.js'
import { dayStartsAt, localDay } from '../../../utils/outreach/sending/ScheduleUtility.js'
import { followUpColumns } from './QueueService.js'

// Wide enough that one bad day at a low cap moves the rate instead of deciding it.
export const BOUNCE_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

// Every hard bounce on file is read in one request and matched here. Filtering by address ids put the list in
// the query string, which got too long and then timed out as separate requests. Bounces are rare, so the read is small.

/**
 * Sends and hard bounces across the trailing window, per day and in total.
 * @param {object} db A service-role client.
 * @returns {Promise<{days: object[], window_days: number, sent: number,
 *   bounced: number, rate: number|null}>} `rate` is a percentage, null when nothing was sent.
 */
export async function bounceRecord(db) {
  const opened = new Date(Date.now() - (BOUNCE_DAYS - 1) * DAY_MS)
  const from = dayStartsAt(opened)

  // Follow-ups run outside the ramp, so they are left out where the step column exists.
  const firstOnly = await followUpColumns(db)
  const sent = await readAll(() => {
    let query = db
      .from('outreach_messages')
      .select('prospect_id, sent_at')
      .eq('direction', 'outbound')
      .eq('status', 'sent')
      .gte('sent_at', from)
    if (firstOnly) query = query.or('step.is.null,step.eq.1')
    return query.order('sent_at', { ascending: true })
  })

  // Days with no sends are included so a gap reads as a quiet day, not a shorter history.
  const days = new Map()
  for (let back = BOUNCE_DAYS - 1; back >= 0; back -= 1) {
    const { date } = localDay(new Date(Date.now() - back * DAY_MS))
    days.set(date, { date, sent: 0, bounced: 0 })
  }

  const dayOf = new Map()
  for (const row of sent.rows) {
    if (!row.sent_at) continue
    const { date } = localDay(new Date(row.sent_at))
    dayOf.set(row.prospect_id, date)
    const day = days.get(date)
    if (day) day.sent += 1
  }

  let bounced = 0
  // A server can send several notices for one address; count the address once.
  const notices = await readAll(() =>
    db
      .from('outreach_messages')
      .select('prospect_id')
      .eq('direction', 'inbound')
      .eq('status', 'bounced')
      .order('id')
  )
  const bouncedIds = new Set()
  for (const row of notices.rows) {
    if (dayOf.has(row.prospect_id)) bouncedIds.add(row.prospect_id)
  }
  for (const id of bouncedIds) {
    const day = days.get(dayOf.get(id))
    if (!day) continue
    day.bounced += 1
    bounced += 1
  }

  const total = sent.rows.length
  return {
    days: [...days.values()].map(day => ({
      ...day,
      rate: day.sent ? (day.bounced / day.sent) * 100 : null,
    })),
    window_days: BOUNCE_DAYS,
    sent: total,
    bounced,
    rate: total ? (bounced / total) * 100 : null,
  }
}
