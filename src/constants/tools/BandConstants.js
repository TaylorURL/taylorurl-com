// Keyed by what `bandOf` in lib/utils/speed-check returns, so a band reads the same everywhere.
export const BANDS = {
  poor: {
    label: 'Poor',
    means:
      'Google rates anything under 50 as poor. People on a phone are left waiting for this page.',
  },
  fair: {
    label: 'Needs improvement',
    means: 'Google says this page needs work. A good score starts at 90.',
  },
  good: {
    label: 'Good',
    means: 'Google calls 90 and up good, and this page is there.',
  },
  plain: {
    label: 'Not scored',
    means:
      'Google couldn’t score this page. Wait six hours and run it again, because a check before then shows this same answer.',
  },
}
