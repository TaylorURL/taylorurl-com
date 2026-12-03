import { useState } from 'react'
import { ThumbsUp } from 'lucide-react'
import ReviewStars from '@components/reviews/ReviewStars'
import TrustpilotLogo from '@components/marks/TrustpilotLogo'
import { reviewSourceInk, reviewSourceMark } from '@utils/reputation/ReviewSourceMarkUtility'
import { CARD } from '@constants/kit/KitStyleConstants'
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
      className="relative flex shrink-0 touch-manipulation items-center gap-2 text-[14px] font-medium text-ink transition-colors duration-150 before:absolute before:-inset-3 before:content-[''] hover:text-[color:var(--review-ink)]"
    >
      {source === 'trustpilot' ? (
        <TrustpilotLogo className="h-[15px] w-auto shrink-0" />
      ) : (
        <>
          {Mark && <Mark className="h-4 w-4" style={{ color: 'var(--mark-brand)' }} />}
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
    <span
      className="flex items-center gap-2 text-[15px] font-semibold"
      style={{ color: 'var(--review-ink)' }}
    >
      <ThumbsUp className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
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
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[13px] font-medium text-ink">
      {missing ? (
        initials
      ) : (
        <img
          src={src}
          alt={`${business} logo`}
          width="44"
          height="44"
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
 * One client review, shared by the home page and case studies so the two never drift.
 * It stretches to the row's height so cards in a row share one bottom edge.
 *
 * @param {object} props
 * @param {{displayUrl: string, name: string, business: string, quote: string,
 *   rating?: number, place?: string, source: string}} props.review An entry
 *   from `CLIENT_REVIEW_LIST`.
 * @param {string} [props.className] Passed to the figure, so the surface
 *   showing it decides its width.
 */
export default function ClientTestimonialCard({ review, className = '' }) {
  return (
    <figure
      className={`review-card ${CARD} relative flex flex-1 flex-col gap-5 overflow-hidden p-6 sm:p-8 ${className}`.trim()}
      data-source={review.source}
      style={{ '--review-ink': reviewSourceInk(review.source) }}
    >
      {/* Room for a two-line business name, so ratings line up across the row. */}
      <figcaption className="flex min-h-[4.0625rem] items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <ClientAvatar
            name={review.name}
            business={review.business}
            displayUrl={review.displayUrl}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="text-[15px] font-medium text-ink">{review.name}</div>
            <a
              href={`https://${review.displayUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              /* Grows the tap area to 44px without growing the text. */
              className="relative touch-manipulation text-[14px] text-ink-mute transition-colors duration-150 before:absolute before:-inset-y-4 before:inset-x-0 before:content-[''] hover:text-[color:var(--review-ink)]"
            >
              {review.business}
            </a>
            {review.place && <div className="text-[14px] text-ink-mute">{review.place}</div>}
          </div>
        </div>
        <ReviewSourceName source={review.source} />
      </figcaption>
      {/* 18px stars, so the rating does not outshine the quote. */}
      {typeof review.rating === 'number' ? (
        <ReviewStars rating={review.rating} source={review.source} size={18} />
      ) : (
        <ReviewEndorsement source={review.source} />
      )}
      <blockquote className="text-[17px] leading-[1.6] text-ink">
        &ldquo;{review.quote}&rdquo;
      </blockquote>
    </figure>
  )
}
