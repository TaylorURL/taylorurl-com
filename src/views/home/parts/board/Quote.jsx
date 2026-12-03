import { TYPE } from '@constants/kit/KitStyleConstants'
import { leadOf } from '../../../../constants/home/BoardConstants'
import { ReviewNetwork } from './ReviewNetwork'

// The score is always the review's own; recommend-only networks say so instead.
export function Quote({ review, sentences = 1, className = '' }) {
  const lead = leadOf(review.quote, sentences)
  return (
    <figure className={className}>
      <ReviewNetwork review={review} />
      <blockquote className="max-w-[30ch] text-[26px] font-medium leading-[1.3] tracking-[-0.02em] text-ink [text-wrap:pretty] sm:text-[32px]">
        “{lead}”
      </blockquote>
      <figcaption className={`${TYPE.small} mt-5`}>
        {review.name}, {review.business} ·{' '}
        {review.rating
          ? `${review.rating}/5 on ${review.network}`
          : `Recommends on ${review.network}`}
      </figcaption>
    </figure>
  )
}
