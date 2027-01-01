import { ReviewVerdict } from './ReviewVerdict'

/**
 * A client's review in full, with who said it and where it was left.
 * @param {{ review: object }} props An entry from `CLIENT_REVIEW_LIST`.
 */
export function OwnerQuote({ review }) {
  return (
    <figure className="tu-quote">
      <blockquote>{review.quote}</blockquote>
      <figcaption>
        <b>{review.name}</b>
        {review.business !== review.name && <span>{review.business}</span>}
        <ReviewVerdict review={review} />
      </figcaption>
    </figure>
  )
}
