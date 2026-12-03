import { useEffect, useState } from 'react'

/**
 * Whether the page is scrolled past a depth in pixels. Watches a sentinel instead of scroll events,
 * so it renders only when the answer changes.
 */
export function useScrolledPast(threshold) {
  const [past, setPast] = useState(false)

  useEffect(() => {
    const sentinel = document.createElement('div')
    sentinel.setAttribute('aria-hidden', 'true')
    Object.assign(sentinel.style, {
      position: 'absolute',
      top: '0',
      left: '0',
      width: '1px',
      height: `${threshold}px`,
      pointerEvents: 'none',
      visibility: 'hidden',
    })
    document.body.appendChild(sentinel)

    const observer = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting))
    observer.observe(sentinel)

    return () => {
      observer.disconnect()
      sentinel.remove()
    }
  }, [threshold])

  return past
}
