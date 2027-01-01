import { ThumbsUp } from 'lucide-react'
import ReviewStars from '@components/reviews/ReviewStars'
import TrustpilotLogo from '@components/marks/TrustpilotLogo'
import { BrandLogo } from '@components/marks/BrandLogo'
import { reviewSource } from '@utils/reputation/ReviewUtility'

/** Where a review was left, linking to the profile. */
function ReviewSourceLink({ review }) {
  const network = reviewSource(review.source)
  if (!network) return null
  return (
    <a
      href={network.reads}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={network.longLabel}
      className="tu-verdict"
    >
      {review.source === 'trustpilot' ? (
        <TrustpilotLogo className="h-[20px] w-auto" />
      ) : (
        <>
          <BrandLogo name={review.source} tile />
          {network.label}
        </>
      )}
      {/* A network with no score, such as Facebook, never shows stars nobody left. */}
      {typeof review.rating === 'number' ? (
        <ReviewStars rating={review.rating} source={review.source} size={18} />
      ) : (
        network.endorses && (
          <span className="tu-brand">
            <ThumbsUp size={18} strokeWidth={2} aria-hidden="true" />
            {network.endorses}
          </span>
        )
      )}
    </a>
  )
}

/**
 * One client review in full, with who said it, a link to their site, and where it was left.
 * @param {object} props
 * @param {object} props.review An entry from `CLIENT_REVIEW_LIST`.
 */
export default function ClientTestimonialCard({ review }) {
  return (
    <figure className="tu-quote" data-source={review.source}>
      <blockquote>{review.quote}</blockquote>
      <figcaption>
        <b>{review.name}</b>
        <span>{[review.business, review.place].filter(Boolean).join(', ')}</span>
        <ReviewSourceLink review={review} />
      </figcaption>
    </figure>
  )
}
