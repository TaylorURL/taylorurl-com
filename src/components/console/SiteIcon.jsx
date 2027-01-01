import { useEffect, useState } from 'react'
import { capturedIcon, iconGround } from '@utils/console/SiteIconUtility'
import { held, remember } from '../../services/console/SiteIconMemoryService'
import { RETRY_ATTEMPTS, retryImage } from '@services/loading/RetryImageService'

// Committed marks are normalized in the repository and keep their colors, which identify a brand at 20px.
// Without one: the site's favicon at three guessed paths, then its first letter.

const CANDIDATES = ['/favicon.ico', '/favicon.png', '/favicon.svg']

/** The letter drawn when a site serves no icon anywhere. */
function initialOf(name) {
  return String(name ?? '?')
    .trim()
    .replace(/^www\./, '')
    .charAt(0)
    .toUpperCase()
}

export function SiteIcon({ host, name, className = '' }) {
  const committed = capturedIcon(host)
  const [attempt, setAttempt] = useState(() => (held(host) === undefined ? 0 : CANDIDATES.length))
  const [found, setFound] = useState(() => held(host) ?? null)
  // True once the committed mark has failed every retry; it then falls back like a host with no mark.
  const [capturedLost, setCapturedLost] = useState(false)

  useEffect(() => {
    const known = held(host)
    setFound(known ?? null)
    setAttempt(known === undefined ? 0 : CANDIDATES.length)
    setCapturedLost(false)
  }, [host])

  const captured = capturedLost ? null : committed
  const live =
    found ?? (attempt < CANDIDATES.length ? `https://${host}${CANDIDATES[attempt]}` : null)
  const src = captured || live
  // Two of the three guessed paths 404 on most hosts; `data-probe` keeps the error collector from filing them.
  const probing = !captured && !found && Boolean(live)

  if (!host || !src) {
    return (
      <span
        className={`console-site-icon console-site-icon-letter ${className}`}
        aria-hidden="true"
      >
        {initialOf(name || host)}
      </span>
    )
  }

  return (
    <img
      // Keyed so a fresh element resets `data-retry`: the retry ladder edits that attribute behind React's back.
      key={`${host}:${captured ? 'mark' : 'live'}`}
      src={src}
      alt=""
      width="16"
      height="16"
      loading="lazy"
      decoding="async"
      data-ground={iconGround(host)}
      data-probe={probing ? '' : undefined}
      // Only the committed mark retries; a failed guess moves to the next path instead.
      data-retry={captured ? String(RETRY_ATTEMPTS) : undefined}
      className={`console-site-icon ${className}`}
      onLoad={() => {
        if (!captured) remember(host, src)
      }}
      onError={event => {
        if (captured) {
          // The last retry removes the attribute before firing, so a missing mark still reports once.
          if (Number(event.currentTarget.getAttribute('data-retry') || 0) > 0) {
            retryImage(event)
            return
          }
          setCapturedLost(true)
          return
        }
        const next = attempt + 1
        setAttempt(next)
        if (next >= CANDIDATES.length) remember(host, null)
      }}
    />
  )
}
