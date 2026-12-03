import { useEffect, useState } from 'react'

/**
 * Whether a media query matches. False until measured so the prerendered HTML matches hydration;
 * `readWhileRendering` reads it at once, for components the prerender never draws.
 *
 * @param {string} query - The query, as `matchMedia` takes it.
 * @param {{ readWhileRendering?: boolean }} [options]
 * @returns {boolean}
 */
export function useMediaQuery(query, { readWhileRendering = false } = {}) {
  const [matches, setMatches] = useState(() =>
    readWhileRendering && typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  )

  useEffect(() => {
    const media = window.matchMedia(query)
    const sync = () => setMatches(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [query])

  return matches
}
