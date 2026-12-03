/**
 * Daily job that moves the sending cap from the trailing hard-bounce record; the math is in RampUtility.
 * Runs before the sending window so each new level gets a full day. A rollback halt holds until cleared in the console.
 */

import { servedHereOr404 } from '../../lib/utils/http/GuardUtility.js'
import { bounceRecord } from '../../lib/services/outreach/sending/BounceService.js'
import { decide } from '../../lib/utils/outreach/sending/RampUtility.js'
import { runJob } from '../../lib/services/outreach/OutreachRuntimeService.js'

// The console cannot reach this switch; while it is off no sends add to the record, so the cap cannot climb.
const ARMED = process.env.OUTREACH_SEND_ARMED === 'true'

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  await runJob({
    request,
    response,
    job: 'ramp',
    work: async ({ db, settings, counts }) => {
      const record = await bounceRecord(db)

      const cap = settings.daily_cap ?? 0

      const verdict = decide({
        cap,
        floor: settings.ramp_floor ?? cap,
        steppedOn: settings.ramp_stepped_on ?? null,
        haltedAt: settings.ramp_halted_at ?? null,
        sending: Boolean(settings.sending_enabled) && ARMED,
        enabled: settings.ramp_enabled !== false,
        record,
      })

      counts.examined = verdict.reading.sent
      counts.changed = verdict.cap === cap ? 0 : 1

      if (verdict.action !== 'hold') {
        const patch = {
          daily_cap: verdict.cap,
          ramp_floor: verdict.floor,
          updated_at: new Date().toISOString(),
        }
        if (verdict.action === 'step') {
          // Texas date from the decision, not a UTC clock: an evening UTC date would cost the ramp a day.
          patch.ramp_stepped_on = verdict.reading.today
        }
        if (verdict.halt) {
          patch.ramp_halted_at = new Date().toISOString()
          patch.ramp_halted_reason = verdict.note
        }

        const { error } = await db.from('outreach_settings').update(patch).eq('id', 1)
        // Must fail loudly: an unwritten rollback leaves the domain sending at the level that breached.
        if (error) throw new Error(`the cap could not be written: ${error.message}`)
      }

      return { action: verdict.action, note: verdict.note, ...verdict.reading, cap: verdict.cap }
    },
  })
}
