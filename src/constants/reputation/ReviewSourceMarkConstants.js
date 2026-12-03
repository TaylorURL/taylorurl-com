import { MarkBBB } from '@components/marks/MarkBBB'
import { MarkFacebook } from '@components/marks/MarkFacebook'
import { MarkGoogle } from '@components/marks/MarkGoogle'
import { MarkTrustpilot } from '@components/marks/MarkTrustpilot'

/** Marks and colours for each review network, keyed like `REVIEW_SOURCES`. The registry holds none because plain node reads it. */
export const REVIEW_SOURCE_DRAWING = {
  bbb: { mark: MarkBBB, ink: 'var(--bbb-blue)', fill: 'var(--bbb-fill)' },
  trustpilot: { mark: MarkTrustpilot, ink: 'var(--tp-ink)', fill: 'var(--tp-fill)' },
  google: {
    mark: MarkGoogle,
    ink: 'var(--google-blue)',
    stars: 'var(--google-gold)',
    fill: 'var(--google-blue)',
  },
  facebook: { mark: MarkFacebook, ink: 'var(--fb-blue)', fill: 'var(--fb-blue)' },
}

export const REVIEW_SOURCE_MARKS = Object.fromEntries(
  Object.entries(REVIEW_SOURCE_DRAWING).map(([key, drawing]) => [key, drawing.mark])
)
