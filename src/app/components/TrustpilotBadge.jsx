import { useEffect, useState } from 'react'
import TrustpilotLogo from '@components/TrustpilotLogo'
import TrustpilotStars from '@components/TrustpilotStars'

const RATING_ENDPOINT = '/api/trustpilot'

/** The wrapper geometry, shared by the placeholder and the badge itself, so the
    one cannot drift from the other. */
function shellClass(onDark) {
  return `inline-flex items-center gap-4 rounded-[var(--r-control)] border px-5 py-3 ${
    onDark
      ? 'border-hair-strong bg-bg text-ink'
      : 'border-hair-paper-strong bg-paper text-ink-paper'
  }`
}

/**
 * The badge's box before the score arrives.
 *
 * It holds the same wrapper, the same gap and the same two stacked lines as the
 * badge, so the section is laid out at its final height from the first paint
 * and nothing moves when the rating lands. The bars stand in for the two lines
 * of text at the heights those lines actually take.
 */
function BadgePlaceholder({ onDark }) {
  const bar = onDark ? 'bg-[color:var(--wash-ink-strong)]' : 'bg-[color:var(--wash-paper-strong)]'
  return (
    <div className={shellClass(onDark)} data-loading="" aria-hidden="true">
      <div className={`h-[18px] w-[102px] rounded ${bar}`} />
      <div className="flex w-[132px] flex-col leading-tight">
        <div className={`h-[12px] rounded ${bar}`} />
        <div className={`mt-[3px] h-[12px] rounded ${bar}`} />
      </div>
    </div>
  )
}

/**
 * The live Trustpilot rating.
 *
 * Three outcomes are kept apart rather than folded into one absence: the score
 * has not arrived yet, which shows the placeholder; it arrived, which shows the
 * badge; and there is nothing to show, which renders nothing at all. Collapsing
 * the first into the third is what makes a badge appear out of nowhere and push
 * the section down as it does.
 *
 * The endpoint decides which of those it is, and answers a body every time. A
 * profile with no reviews on it comes back as a count of zero, and a profile
 * that could not be read comes back as a 503 the endpoint has already reported.
 */
export default function TrustpilotBadge({ profileUrl, variant = 'paper' }) {
  const [standing, setStanding] = useState(null)
  const [settled, setSettled] = useState(false)
  const onDark = variant === 'dark'

  useEffect(() => {
    const controller = new AbortController()
    fetch(RATING_ENDPOINT, { signal: controller.signal })
      .then(response => (response.ok ? response.json() : null))
      .then(data => {
        if (data?.reviewCount > 0 && data?.rating > 0) setStanding(data)
        setSettled(true)
      })
      .catch(error => {
        if (error?.name !== 'AbortError') setSettled(true)
      })
    return () => controller.abort()
  }, [])

  if (!settled) return <BadgePlaceholder onDark={onDark} />
  if (!standing) return null

  const { rating, reviewCount, label } = standing
  const stars = standing.stars > 0 ? standing.stars : rating

  return (
    <a
      href={profileUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-ground={onDark ? 'dark' : undefined}
      className={`group transition duration-200 ease-out hover:border-accent/60 ${shellClass(onDark)}`}
      aria-label={`${label}, ${rating} out of 5 based on ${reviewCount} Trustpilot reviews`}
    >
      <TrustpilotStars rating={stars} size={18} />
      <div className="flex flex-col leading-tight">
        <span className="section-label-sm text-accent">
          {label} · {rating.toFixed(1)} / 5
        </span>
        <span
          className={`flex items-center gap-1.5 text-[12px] ${onDark ? 'text-ink-soft' : 'text-paper-soft'}`}
        >
          {reviewCount.toLocaleString()} review{reviewCount === 1 ? '' : 's'} on
          <TrustpilotLogo className="h-3 w-auto" />
        </span>
      </div>
    </a>
  )
}
