// Keyed by what `bandOf` in lib/utils/speed-check returns, so a band reads the same everywhere.
export const BANDS = {
  poor: {
    label: 'Poor',
    means:
      'Google files anything under 50 as poor. People on a phone are left waiting for this page.',
  },
  fair: {
    label: 'Needs improvement',
    means: 'Google wants work done on this page. The band it calls good starts at 90.',
  },
  good: {
    label: 'Good',
    means: 'Google calls 90 and up good, and this page is there.',
  },
  plain: {
    label: 'Not scored',
    means:
      'Google could not put a number on this page. Leave it six hours, then run it again. A check before that shows this same answer.',
  },
}
