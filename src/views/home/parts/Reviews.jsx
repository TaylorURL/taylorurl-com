import { reviewFor, reviewSource } from '@utils/reputation/ReviewUtility'
import { REVIEW_STANDINGS } from '@constants/reputation/ReviewStandingConstants'
import { BBB_SEAL_HEIGHT, BBB_SEAL_SRC, BBB_SEAL_WIDTH } from '@constants/reputation/BBBConstants'
import { bbbAccredited } from '@utils/reputation/BBBUtility'
import { PUBLISHES_REVIEWS } from '../../../../lib/constants/site/CurrentSiteConstants.js'
import { Band } from '@components/site/Band'
import { BrandLogo } from '@components/marks/BrandLogo'
import { OwnerQuote } from '@components/reviews/OwnerQuote'
import ReviewStars from '@components/reviews/ReviewStars'

const SHOWN = [
  'ccscaleservices.com',
  'rootriseholdings.com',
  'djrxexcellence.com',
  'baytowngokarts.com',
]

export default function Reviews() {
  if (!PUBLISHES_REVIEWS) return null
  const google = REVIEW_STANDINGS.google
  const bbb = reviewSource('bbb')

  return (
    <Band ground="navy">
      <h2 className="tu-h2">From the owners</h2>
      <div className="tu-quotes">
        {SHOWN.map(host => (
          <OwnerQuote key={host} review={reviewFor(host)} />
        ))}
      </div>
      <div className="tu-standing">
        <a href={reviewSource('google').reads} target="_blank" rel="noopener noreferrer">
          <BrandLogo name="google" tile />
          <b>{google.rating.toFixed(1)} on Google</b>
          <ReviewStars rating={google.rating} source="google" size={18} />
          {google.reviewCount} reviews
        </a>
        {bbbAccredited() && bbb.reads && (
          <a href={bbb.reads} target="_blank" rel="noopener noreferrer">
            <img
              src={BBB_SEAL_SRC}
              width={BBB_SEAL_WIDTH}
              height={BBB_SEAL_HEIGHT}
              alt={bbb.longLabel}
              loading="lazy"
              decoding="async"
            />
          </a>
        )}
      </div>
    </Band>
  )
}
