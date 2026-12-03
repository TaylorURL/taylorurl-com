import { bandOf } from '@lib/utils/outreach/audit/BandUtility.js'

// Cut-offs come from `bandOf`, shared with the outreach audit and speed-check endpoint, so bands agree everywhere.
export const BANDS = {
  poor: { label: 'Poor', ink: 'text-[color:var(--danger)]', stroke: 'var(--danger)' },
  fair: { label: 'Needs improvement', ink: 'text-[color:var(--warn)]', stroke: 'var(--warn)' },
  good: { label: 'Good', ink: 'text-[color:var(--live)]', stroke: 'var(--live)' },
  plain: { label: 'Not scored', ink: 'text-ink', stroke: 'transparent' },
}

/** The band a score out of a hundred sits in, as `BANDS` draws it. */
export const toneOf = score => BANDS[bandOf(score)] ?? BANDS.plain

/** The line a run that did not finish carries, under the form rather than a field. */
export const RUN_FAULT = 'text-[14px] leading-snug text-[color:var(--danger)]'
