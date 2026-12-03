import { Star } from 'lucide-react'
import TrustpilotStars from '@components/reviews/TrustpilotStars'
import { reviewSourceStarInk } from '@utils/reputation/ReviewSourceMarkUtility'
import { reviewSource } from '@constants/reputation/ReviewConstants'

/** How far the rating carries into one star, clamped to that star. */
function reachInto(rating, index) {
  return Math.max(0, Math.min(1, rating - index))
}

/**
 * A rating drawn the network's own way, never in house style, so it reads as theirs.
 *
 * @param {object} props
 * @param {number} [props.rating] The score out of five, drawn to the half star.
 * @param {string} [props.source] A `REVIEW_SOURCES` key.
 * @param {number} [props.size] The height of one star in pixels.
 * @param {string} [props.className] Passed to the row.
 */
export default function ReviewStars({
  rating = 5,
  source = 'trustpilot',
  size = 22,
  className = '',
}) {
  if (source === 'trustpilot') {
    return <TrustpilotStars rating={rating} size={size} className={className} />
  }

  const ink = reviewSourceStarInk(source)
  const label = reviewSource(source)?.label ?? 'this listing'

  return (
    <div
      className={`flex gap-[3px] ${className}`}
      role="img"
      aria-label={`Rated ${rating} out of 5 on ${label}`}
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="relative block shrink-0"
          style={{ width: `${size}px`, height: `${size}px` }}
        >
          <Star
            className="absolute inset-0"
            strokeWidth={1.5}
            style={{ width: `${size}px`, height: `${size}px`, color: 'var(--paper-ink-ghost)' }}
          />
          {/* Cropped over the ghosted star, so a half shows as a half. */}
          <span
            className="absolute inset-y-0 left-0 block overflow-hidden"
            style={{ width: `${reachInto(rating, index) * 100}%` }}
          >
            <Star
              strokeWidth={0}
              style={{ width: `${size}px`, height: `${size}px`, color: ink, fill: ink }}
            />
          </span>
        </span>
      ))}
    </div>
  )
}
