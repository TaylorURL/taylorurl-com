import ReviewStars from '@components/reviews/ReviewStars'
import TrustpilotLogo from '@components/marks/TrustpilotLogo'
import { BrandLogo } from '@components/marks/BrandLogo'
import { reviewSource } from '@constants/reputation/ReviewConstants'

/** What a review came to, in the network's own logo and stars, linking to where it was left. */
export function ReviewVerdict({ review }) {
  const source = reviewSource(review.source)
  const rated = typeof review.rating === 'number'
  return (
    <a
      className="tu-verdict"
      href={source.reads}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={
        rated
          ? `${review.rating} out of 5 on ${source.label}`
          : `${source.endorses} on ${source.label}`
      }
    >
      {review.source === 'trustpilot' ? (
        <TrustpilotLogo className="h-[20px] w-auto" />
      ) : (
        <>
          <BrandLogo name={review.source} tile />
          {rated ? source.label : `${source.endorses} on ${source.label}`}
        </>
      )}
      {rated && <ReviewStars rating={review.rating} source={review.source} size={18} />}
    </a>
  )
}
