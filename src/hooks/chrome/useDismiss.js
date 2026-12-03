import { useEffect, useRef } from 'react'

/**
 * Closes an open menu on a press outside it or on Escape, which returns focus to `trigger`.
 *
 * @param {boolean} open - whether the menu is showing
 * @param {{current: HTMLElement|null}} holder - the element holding the menu and its control
 * @param {string} trigger - the selector, inside `holder`, of the control focus goes back to
 * @param {() => void} onClose
 */
export function useDismiss(open, holder, trigger, onClose) {
  const latest = useRef(onClose)
  latest.current = onClose

  useEffect(() => {
    if (!open) return undefined
    const away = event => {
      if (!holder.current?.contains(event.target)) latest.current()
    }
    const key = event => {
      if (event.key !== 'Escape') return
      latest.current()
      holder.current?.querySelector(trigger)?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [open, holder, trigger])
}
