import { m } from 'framer-motion'
import TrustpilotLogo from '@components/TrustpilotLogo'
import TrustpilotStars from '@components/TrustpilotStars'
import { staggerChild } from '@constants/animations'
import { reviewLogoSrc } from '@data/reviews'
import SpotlightCard from '@reactbits/SpotlightCard/SpotlightCard'

/**
 * The reviewer's own mark, on a white tile.
 *
 * The ground is white in both themes rather than the section's, because these
 * are logos drawn for a light background and one of them is mostly black. A
 * tile that followed the theme would take that mark down to a silhouette of
 * itself on the dark side.
 *
 * The initials stay underneath as the fallback, so a logo that has not been
 * captured yet leaves a labelled tile rather than a hole.
 */
function ClientAvatar({ name, business, displayUrl }) {
  const initials = name
    .split(' ')
    .map(part => part[0])
    .join('')
  return (
    <div className="border-hair-paper-strong relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[var(--r-control)] border bg-white text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--on-white)]">
      {initials}
      <img
        src={reviewLogoSrc(displayUrl)}
        alt={`${business} logo`}
        width="44"
        height="44"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-contain p-1"
        onError={event => {
          event.currentTarget.style.display = 'none'
        }}
      />
    </div>
  )
}

/**
 * One client review, drawn the same wherever it is shown.
 *
 * The home page shows every review together and a case study shows the one
 * about that build, so the card is held here rather than in either. Two copies
 * would drift, and a reader who met the same quote under two different marks
 * has been given a reason to doubt both.
 *
 * The figcaption is the whole claim: the reviewer's name, the site they are
 * talking about, and the Trustpilot mark that says the words can be found on a
 * profile. It stays on the case-study page even though the page already names
 * the business, because a quote a reader cannot trace is worth less than the
 * space it takes.
 *
 * @param {object} props
 * @param {{displayUrl: string, name: string, business: string, quote: string,
 *   rating: number, place: string}} props.review An entry from
 *   `TRUSTPILOT_REVIEW_LIST`.
 * @param {number} [props.index] Position in its row, which sets how long the
 *   card waits before it arrives.
 */
export default function ClientTestimonialCard({ review, index = 0 }) {
  return (
    <m.figure {...staggerChild(index, 0.06)} className="h-full">
      <SpotlightCard
        className="card-lift group flex h-full flex-col gap-8 bg-paper p-8 sm:p-10"
        spotlightColor="var(--spotlight-soft)"
      >
        <div className="flex items-center justify-between gap-4">
          <TrustpilotStars rating={review.rating} size={22} />
          <TrustpilotLogo className="h-[15px] w-auto shrink-0 text-ink-paper" />
        </div>
        <blockquote className="flex-1 text-[19px] leading-[1.5] tracking-tight text-ink-paper">
          &ldquo;{review.quote}&rdquo;
        </blockquote>
        <figcaption className="border-hair-paper flex items-center gap-4 border-t pt-5">
          <ClientAvatar
            name={review.name}
            business={review.business}
            displayUrl={review.displayUrl}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="text-[14px] font-semibold text-ink-paper">{review.name}</div>
            <a
              href={`https://${review.displayUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              /* The name is set at the small label size and is the only thing
                 in the caption a reader can press, so the drawing stays at its
                 twelve pixels and the reach around it is opened to the forty-four
                 a thumb needs. The two lines it grows over carry no action of
                 their own, so nothing is taken from them. */
              className="section-label-sm text-paper-faint relative touch-manipulation transition-colors duration-200 before:absolute before:-inset-y-4 before:inset-x-0 before:content-[''] hover:text-[color:var(--tp-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] active:scale-[0.97]"
            >
              {review.business}
            </a>
            <div className="section-label-sm text-paper-faint">{review.place}</div>
          </div>
        </figcaption>
      </SpotlightCard>
    </m.figure>
  )
}
