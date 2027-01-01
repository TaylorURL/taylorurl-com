import { BBB_SEAL_HEIGHT, BBB_SEAL_RADIUS, BBB_SEAL_SRC, BBB_SEAL_WIDTH } from './BBBConstants.js'
import { bbbAccredited } from '../../utils/reputation/BBBUtility.js'

// Copied by hand from each profile, since these networks have no usable API. A check fails on a
// reading older than REVIEW_STANDING_MAX_AGE_DAYS; a zero is kept so it still has a date.
export const REVIEW_STANDINGS = {
  // BBB publishes no score; the seal stands in for stars.
  bbb: {
    seal: bbbAccredited()
      ? {
          src: BBB_SEAL_SRC,
          width: BBB_SEAL_WIDTH,
          height: BBB_SEAL_HEIGHT,
          radius: BBB_SEAL_RADIUS,
        }
      : undefined,
    verdict: bbbAccredited() ? 'BBB Accredited Business' : undefined,
    reviewCount: 0,
    capturedAt: '2026-09-04',
  },
  google: { rating: 5, reviewCount: 2, capturedAt: '2026-09-04' },
  // Facebook collects recommendations, so there is no rating.
  facebook: { reviewCount: 2, capturedAt: '2026-09-04' },
}

/** How old a hand-read standing may be before the check refuses it. */
export const REVIEW_STANDING_MAX_AGE_DAYS = 180
