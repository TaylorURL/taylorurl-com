import { ThumbsUp } from 'lucide-react'
import GoogleLogo from '@components/marks/GoogleLogo'
import TrustpilotLogo from '@components/marks/TrustpilotLogo'
import { reviewSourceInk, reviewSourceMark } from '@utils/reputation/ReviewSourceMarkUtility'
import ReviewStars from '@components/reviews/ReviewStars'
import { reviewSource } from '@constants/reputation/ReviewConstants'

// Uses each network's own logo and star style so the review visibly comes from them.
// A recommend-only network gets a thumb, never five stars nobody left.
export function ReviewNetwork({ review }) {
  const network = reviewSource(review.source)
  if (!network) return null
  const Mark = reviewSourceMark(review.source)
  const logo =
    review.source === 'trustpilot' ? (
      <TrustpilotLogo className="h-[22px] w-auto shrink-0" title="Trustpilot" />
    ) : (
      <>
        {review.source === 'google' ? (
          <GoogleLogo className="h-[22px] w-[22px] shrink-0" title="" />
        ) : (
          Mark && <Mark className="h-[22px] w-[22px]" style={{ color: 'var(--mark-brand)' }} />
        )}
        <span>{review.source === 'google' ? 'Google Reviews' : network.label}</span>
      </>
    )
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
      <a
        href={network.reads}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${network.longLabel}: read the reviews`}
        className="relative flex touch-manipulation items-center gap-2 text-[16px] font-medium text-ink transition-opacity duration-150 before:absolute before:-inset-3 before:content-[''] hover:opacity-80"
      >
        {logo}
      </a>
      {typeof review.rating === 'number' ? (
        <ReviewStars rating={review.rating} source={review.source} size={20} />
      ) : (
        network.endorses && (
          <span
            className="flex items-center gap-2 text-[15px] font-semibold"
            style={{ color: reviewSourceInk(review.source) }}
          >
            <ThumbsUp className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
            {network.endorses}
          </span>
        )
      )}
    </div>
  )
}
