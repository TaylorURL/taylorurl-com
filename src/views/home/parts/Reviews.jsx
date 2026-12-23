import { Link } from 'react-router-dom'
import { reviewFor, reviewSource } from '@constants/reputation/ReviewConstants'
import { REVIEW_STANDINGS } from '@constants/reputation/ReviewStandingConstants'
import { bbbAccredited } from '@constants/reputation/BBBConstants'
import { clientSite } from '@constants/home/BoardConstants'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { PUBLISHES_REVIEWS } from '../../../../lib/constants/site/CurrentSiteConstants.js'
import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { Message } from '@components/site/Message'
import { Question } from '@components/site/Question'

const PAIRED = ['djrxexcellence.com', 'ccscaleservices.com']
const ALONE = ['rootriseholdings.com', 'baytowngokarts.com']

function verdictOf(review) {
  const source = reviewSource(review.source)
  return typeof review.rating === 'number'
    ? `${review.rating} out of 5 on ${source.label}`
    : `${source.endorses} on ${source.label}`
}

function Said({ review }) {
  return (
    <figure className="tu-said">
      <Message from="me" as="blockquote">
        {review.quote}
      </Message>
      <figcaption>
        <b>{review.name}</b>
        {review.business !== review.name && <span>{review.business}</span>}
        <a href={reviewSource(review.source).reads} target="_blank" rel="noopener noreferrer">
          {verdictOf(review)}
        </a>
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
      <p className="tu-standing">
        <a href={reviewSource('google').reads} target="_blank" rel="noopener noreferrer">
          {google.rating.toFixed(1)} on Google from {google.reviewCount} reviews
        </a>
        {bbbAccredited() && bbb.reads && (
          <a href={bbb.reads} target="_blank" rel="noopener noreferrer">
            {bbb.longLabel}
          </a>
        )}
      </p>
    </Band>
  )
}
