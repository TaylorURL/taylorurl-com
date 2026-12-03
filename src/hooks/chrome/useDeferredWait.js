import { useEffect, useRef, useState } from 'react'

// Answers faster than this draw no placeholder, so nothing flickers.
const DEFAULT_DELAY_MS = 180

// Once shown, a placeholder stays at least this long so it doesn't read as a fault.
const DEFAULT_HOLD_MS = 420

/**
 * Gives a loading placeholder a delay before it shows and a minimum time on screen.
 *
 * @param {boolean} waiting - Whether the thing being waited on is outstanding.
 * @param {{delay?: number, hold?: number}} [options] - `delay` is how long an
 *   answer has to arrive before nothing is drawn; `hold` is the shortest time a
 *   placeholder stays once it has been drawn.
 * @returns {{blocked: boolean, visible: boolean}} `blocked` while the placeholder is mounted, `visible` while it is opaque.
 */
export function useDeferredWait(waiting, options = {}) {
  const { delay = DEFAULT_DELAY_MS, hold = DEFAULT_HOLD_MS } = options
  const [visible, setVisible] = useState(false)
  const shownAt = useRef(0)

  useEffect(() => {
    if (waiting) {
      if (visible) return undefined
      const timer = setTimeout(() => {
        shownAt.current = Date.now()
        setVisible(true)
      }, delay)
      return () => clearTimeout(timer)
    }

    if (!visible) return undefined
    const remaining = hold - (Date.now() - shownAt.current)
    if (remaining <= 0) {
      setVisible(false)
      return undefined
    }
    const timer = setTimeout(() => setVisible(false), remaining)
    return () => clearTimeout(timer)
  }, [waiting, visible, delay, hold])

  return { blocked: waiting || visible, visible }
}
