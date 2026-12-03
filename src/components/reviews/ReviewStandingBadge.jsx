import { ThumbsUp } from 'lucide-react'
import ReviewStars from '@components/reviews/ReviewStars'
import TrustpilotLogo from '@components/marks/TrustpilotLogo'
import {
  reviewSourceFill,
  reviewSourceInk,
  reviewSourceMark,
} from '@utils/reputation/ReviewSourceMarkUtility'
import { reviewSource } from '@constants/reputation/ReviewConstants'

/** Shared by the placeholder and every badge, so none drift. */
const SHELL =
  'border-hair-paper-strong flex h-full w-full items-center justify-center gap-4 rounded-[var(--r-control)] border bg-paper px-5 py-3 text-ink-paper'

/** The focus ring is drawn inside the badge, because the scrolling rail clips anything outside it. */
const RING = 'focus-visible:outline-offset-[-4px]'

/** Sized to its content rather than the widest network, so long badges still fit a phone. */
const GLYPH = 'flex shrink-0 items-center'

/** Placeholder at the badge's final height, so nothing shifts when a rating lands. */
function StandingPlaceholder() {
  const bar = 'bg-[color:var(--wash-paper-strong)]'
  return (
    <div className={SHELL} data-loading="" aria-hidden="true">
      <div className={`${GLYPH} h-[18px] w-[102px] rounded ${bar}`} />
      <div className="flex w-[9.5rem] flex-col leading-tight">
        <div className={`h-[12px] rounded ${bar}`} />
        <div className={`mt-[3px] h-[12px] rounded ${bar}`} />
      </div>
    </div>
  )
}

/**
 * The standing drawn the network's way: stars for scored networks, BBB's torch, Facebook's
 * recommend chip. Networks without a score never get invented stars.
 *
 * @param {{ standing: object }} props A standing carrying the network's key.
 */
function StandingRating({ standing }) {
  const { key, rating, stars, seal } = standing
  if (typeof rating === 'number') {
    return <ReviewStars rating={stars ?? rating} source={key} size={18} />
  }
  if (seal) {
    const Mark = reviewSourceMark(key)
    if (!Mark) return null
    return (
      <Mark
        className="h-[18px] w-[18px] shrink-0"
        style={{ color: reviewSourceInk(key) }}
        aria-hidden="true"
      />
    )
  }
  return (
    <span
      className="flex h-[18px] items-center rounded-[var(--r-tiny)] px-2 leading-none"
      style={{ backgroundColor: reviewSourceFill(key), color: 'var(--on-accent)' }}
    >
      <ThumbsUp className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
    </span>
  )
}

/**
 * The network's name: Trustpilot as its wordmark, others as mark and name.
 *
 * @param {{ source: object }} props An entry from `REVIEW_SOURCES`.
 */
function StandingNetwork({ source }) {
  if (source.key === 'trustpilot') return <TrustpilotLogo className="h-3 w-auto" />
  const Mark = reviewSourceMark(source.key)
  return (
    <span className="inline-flex items-center gap-1">
      {Mark && <Mark className="h-3 w-3" style={{ color: 'var(--mark-brand)' }} />}
      {source.label}
    </span>
  )
}

/**
 * The network's verdict and score, words first, as Trustpilot prints it.
 *
 * @param {object} standing A standing carrying the network's key.
 * @param {object} source The entry from `REVIEW_SOURCES` it belongs to.
 * @returns {string} One short line.
 */
function verdictOf(standing, source) {
  const score = typeof standing.rating === 'number' ? `${standing.rating.toFixed(1)} / 5` : ''
  if (!score) return standing.verdict ?? source.endorses ?? source.longLabel
  return standing.verdict ? `${standing.verdict} · ${score}` : score
}

/** A fixed locale, so prerender and hydration format counts the same. */
const COUNT = new Intl.NumberFormat('en-US')

/**
 * The count line. With zero reviews it names who gave the rating instead.
 *
 * @param {object} standing A standing carrying the network's key.
 * @param {object} source The entry from `REVIEW_SOURCES` it belongs to.
 * @returns {string} The lead of the second line, ending in the word before the
 *   network's name.
 */
function countOf(standing, source) {
  const count = standing.reviewCount
  if (!(count > 0)) return 'Rated by'
  const word = source.endorses ? 'recommendation' : 'review'
  return `${COUNT.format(count)} ${word}${count === 1 ? '' : 's'} on`
}

/**
 * The link's label for screen readers.
 *
 * @param {object} standing A standing carrying the network's key.
 * @param {object} source The entry from `REVIEW_SOURCES` it belongs to.
 * @returns {string} The link's label.
 */
function labelOf(standing, source) {
  const count = standing.reviewCount
  const on = source.label
  if (typeof standing.rating === 'number') {
    return `${standing.rating} out of 5 based on ${COUNT.format(count)} ${on} review${
      count === 1 ? '' : 's'
    }`
  }
  if (standing.seal) return `${standing.verdict}, on the ${on} profile`
  return `Recommended by ${COUNT.format(count)} ${count === 1 ? 'person' : 'people'} on ${on}`
}

/**
 * One network's standing, linked to its source and in its own colours,
 * so it cannot read as a score the site gave itself.
 *
 * @param {object} props
 * @param {object} props.standing A showable standing, carrying the key of the
 *   network it belongs to. `pending` instead draws the placeholder, which is
 *   what a live reading that has not arrived yet holds its place with.
 */
export default function ReviewStandingBadge({ standing }) {
  if (standing.pending) return <StandingPlaceholder />
  const source = reviewSource(standing.key)
  if (!source) return null

  return (
    <a
      href={source.reads}
      target="_blank"
      rel="noopener noreferrer"
      className={`group transition duration-200 ease-out hover:border-accent/60 ${SHELL} ${RING}`}
      aria-label={labelOf(standing, source)}
    >
      <span className={GLYPH}>
        <StandingRating standing={standing} />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="section-label-sm text-accent">{verdictOf(standing, source)}</span>
        <span className="flex items-center gap-1.5 whitespace-nowrap text-[12px] text-paper-soft">
          {countOf(standing, source)}
          <StandingNetwork source={source} />
        </span>
      </span>
    </a>
  )
}
