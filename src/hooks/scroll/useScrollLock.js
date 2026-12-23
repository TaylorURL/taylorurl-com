import { useEffect } from 'react'

/**
 * Locks page scroll while a layer is open, then jumps back to the exact offset (a smooth scroll
 * would animate a move that never happened).
 * @param {boolean} [holding] - Whether the layer is open; leave out if it only exists while open.
 */
export function useScrollLock(holding = true) {
  useEffect(() => {
    if (!holding) return undefined
    const held = window.scrollY
    const root = document.documentElement
    const heldOverflow = root.style.overflow
    // The root only: a body that hides its overflow too takes the sticky header off the screen.
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = heldOverflow
      window.scrollTo({ top: held, behavior: 'instant' })
    }
  }, [holding])
}
