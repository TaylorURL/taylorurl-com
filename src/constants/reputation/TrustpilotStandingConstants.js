/**
 * Fallback for `/api/trustpilot` when the live read fails, served only while younger
 * than STANDING_MAX_AGE_DAYS. Written by `npm run refresh:trustpilot`.
 */
export const TRUSTPILOT_STANDING = {
  rating: 4.3,
  stars: 4.5,
  reviewCount: 7,
  label: 'Excellent',
  capturedAt: '2026-08-29',
}

export const STANDING_MAX_AGE_DAYS = 30
