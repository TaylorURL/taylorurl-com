import { useState } from 'react'
import { ThumbsUp } from 'lucide-react'
import ReviewStars from '@components/reviews/ReviewStars'
import TrustpilotLogo from '@components/marks/TrustpilotLogo'
import { reviewSourceInk, reviewSourceMark } from '@utils/reputation/ReviewSourceMarkUtility'
import { Message } from '@components/site/Message'
import { retryImage, RETRY_ATTEMPTS } from '@utils/loading/RetryImageUtility'
import { reviewLogoSrc, reviewSource } from '@constants/reputation/ReviewConstants'

/**
 * The review network's mark in the card corner, linking to the profile.
 *
 * @param {{ source: string }} props A `REVIEW_SOURCES` key.
 */
function ReviewSourceName({ source }) {
  const network = reviewSource(source)
  if (!network) return null
  const Mark = reviewSourceMark(source)
  return (
    <a
      href={network.reads}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={network.longLabel}
      /* Grows the tap area to 44px without growing the mark. */
      className="relative flex shrink-0 touch-manipulation items-center gap-2 font-semibold underline-offset-4 before:absolute before:-inset-4 before:content-[''] hover:underline"
    >
      {source === 'trustpilot' ? (
        <TrustpilotLogo className="h-[15px] w-auto shrink-0" />
      ) : (
        <>
          {Mark && <Mark className="h-4 w-4" style={{ color: 'var(--review-ink)' }} />}
          {network.label}
        </>
      )}
    </a>
  )
}

/**
 * Drawn where a network has no score, such as Facebook: a card never shows stars nobody left.
 *
 * @param {{ source: string }} props A `REVIEW_SOURCES` key.
 */
function ReviewEndorsement({ source }) {
  const word = reviewSource(source)?.endorses
  if (!word) return null
  return (
    <span className="flex items-center gap-2 font-semibold">
      <ThumbsUp
        className="h-[20px] w-[20px]"
        style={{ color: 'var(--review-ink)' }}
        strokeWidth={2}
        aria-hidden="true"
      />
      {word}
    </span>
  )
}

/**
 * The client's logo, retried with `retryImage` because /images/ is cached for a year even on failure.
 * Initials show only when no logo loads, since a transparent logo would show them through.
 */
function ClientAvatar({ name, business, displayUrl }) {
  const src = reviewLogoSrc(displayUrl)
  const [missing, setMissing] = useState(!src)
  const initials = name
    .split(' ')
    .map(part => part[0])
    .join('')
  /* Read before `retryImage` removes the attribute. Gives up only when no retries remain,
     the same test index.html uses to report the fault. */
  function lost(event) {
    const recovering = Number(event.currentTarget.getAttribute('data-retry') || 0) > 0
    retryImage(event)
    if (!recovering) setMissing(true)
  }
  return (
    <div className="flex h-14 w-14 shrink-0 items-center justify-center bg-[#071a3d] text-[16px] font-semibold text-white">
      {missing ? (
        initials
      ) : (
        <img
          src={src}
          alt={`${business} logo`}
          width="56"
          height="56"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
          data-retry={String(RETRY_ATTEMPTS)}
          onError={lost}
        />
      )}
    </div>
  )
}

/**
 * One client review: their words as the message they sent, with who sent it underneath.
 * @param {object} props
 * @param {object} props.review An entry from `CLIENT_REVIEW_LIST`.
 */
export default function ClientTestimonialCard({ review }) {
  return (
    <figure data-source={review.source} style={{ '--review-ink': reviewSourceInk(review.source) }}>
      <Message
        as="blockquote"
        className="!text-[clamp(23px,3.3vw,50px)] !leading-[1.16] tracking-[-0.02em] [--px:clamp(7px,0.8vw,12px)]"
      >
        {review.quote}
      </Message>
      <figcaption className="mt-5 flex flex-wrap items-center justify-end gap-x-10 gap-y-5">
        <div className="flex min-w-0 items-center gap-4">
          <ClientAvatar
            name={review.name}
            business={review.business}
            displayUrl={review.displayUrl}
          />
          <div className="flex min-w-0 flex-col leading-[1.3]">
            <b className="font-bold">{review.name}</b>
            <a
              href={`https://${review.displayUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              /* Grows the tap area to 44px without growing the text. */
              className="relative underline-offset-4 before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] hover:underline"
            >
              {review.business}
            </a>
            {review.place && <span className="text-[16px]">{review.place}</span>}
          </div>
        </div>
        <div className="flex items-center gap-5">
          {typeof review.rating === 'number' ? (
            <ReviewStars rating={review.rating} source={review.source} size={26} />
          ) : (
            <ReviewEndorsement source={review.source} />
          )}
          <ReviewSourceName source={review.source} />
        </div>
      </figcaption>
    </figure>
  )
}
