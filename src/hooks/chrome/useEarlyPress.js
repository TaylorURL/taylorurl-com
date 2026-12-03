import { useEffect } from 'react'

// The control the boot held, between the moment React takes the page's events
// over and the moment the page is live enough to answer it.
let held = null

/**
 * Call right before `hydrateRoot`: any later and a press in the gap is answered twice.
 * Without the prerendered boot (dev server, tests) it reports nothing pressed.
 */
export function takeEarlyPress() {
  held = typeof window.__earlyPress === 'function' ? window.__earlyPress() : null
}

/**
 * Replays the press caught before the page was live, a task after the first effect, since a click
 * fired inside an effect is dropped. Skips a control that was replaced or disabled since.
 */
export function useEarlyPress() {
  useEffect(() => {
    const control = held
    held = null
    if (!control) return undefined
    const press = setTimeout(() => {
      if (control.isConnected && !control.disabled) control.click()
    }, 0)
    return () => clearTimeout(press)
  }, [])
}
