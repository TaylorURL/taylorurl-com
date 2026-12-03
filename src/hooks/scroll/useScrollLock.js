import { useEffect } from 'react'

/**
 * Locks page scroll while a layer is open, then restores the exact offset.
 * The restore is instant: a smooth scroll would animate a move that never happened.
 * @param {boolean} [holding] - Whether the layer is open. A layer that only
 *   exists while it is open leaves it out.
 */
export function useScrollLock(holding = true) {
  useEffect(() => {
    if (!holding) return undefined
    const held = window.scrollY
    const root = document.documentElement
    const heldOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      root.style.overflow = heldOverflow
      document.body.style.overflow = ''
      window.scrollTo({ top: held, behavior: 'instant' })
    }
  }, [holding])
}
