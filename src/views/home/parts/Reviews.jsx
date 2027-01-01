import { Link } from 'react-router-dom'
import { reviewFor, reviewSource } from '@utils/reputation/ReviewUtility'
import { REVIEW_STANDINGS } from '@constants/reputation/ReviewStandingConstants'
import { BBB_SEAL_HEIGHT, BBB_SEAL_SRC, BBB_SEAL_WIDTH } from '@constants/reputation/BBBConstants'
import { bbbAccredited } from '@utils/reputation/BBBUtility'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { PUBLISHES_REVIEWS } from '../../../../lib/constants/site/CurrentSiteConstants.js'
import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { Message } from '@components/site/Message'
import { Question } from '@components/site/Question'
import { BrandLogo } from '@components/marks/BrandLogo'
import ReviewStars from '@components/reviews/ReviewStars'
import { ReviewVerdict } from '@components/reviews/ReviewVerdict'

const PAIRED = ['djrxexcellence.com', 'ccscaleservices.com']
const ALONE = ['rootriseholdings.com', 'baytowngokarts.com']

function Said({ review }) {
  return (
    <figure className="tu-said">
      <Message from="me" as="blockquote">
        {review.quote}
      </Message>
      <figcaption>
        <b>{review.name}</b>
        {review.business !== review.name && <span>{review.business}</span>}
        <ReviewVerdict review={review} />
      </figcaption>
    </figure>
  )
}

export default function Reviews() {
  if (!PUBLISHES_REVIEWS) return null
  const google = REVIEW_STANDINGS.google
  const bbb = reviewSource('bbb')

  return (
    <Band ground="navy">
      <Question>What do they say about you?</Question>
      {PAIRED.map(host => {
        const project = clientSite(host)
        return (
          <div className="tu-pair" key={host}>
            <Link to={studyHref(project)} aria-label={`${project.name}, the case study`}>
              <ClientShot project={project} sizes="(min-width: 900px) 58vw, 90vw" />
            </Link>
            <Said review={reviewFor(host)} />
          </div>
        )
      })}
      <div className="tu-alone">
        {ALONE.map(host => (
          <Said key={host} review={reviewFor(host)} />
        ))}
      </div>
      <div className="tu-standing">
        <a href={reviewSource('google').reads} target="_blank" rel="noopener noreferrer">
          <BrandLogo name="google" tile />
          {google.rating.toFixed(1)} on Google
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
