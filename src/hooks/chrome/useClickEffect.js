import { useEffect } from 'react'

/**
 * Draws a ring at the click point on its own fixed layer with no pointer events, so overflow can't clip it.
 * Left button only, and nothing under reduced motion.
 */
export function useClickEffect() {
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')

    const layer = document.createElement('div')
    layer.className = 'click-layer'
    layer.setAttribute('aria-hidden', 'true')
    document.body.appendChild(layer)

    const draw = event => {
      if (still.matches || event.button !== 0) return
      const ripple = document.createElement('span')
      ripple.className = 'click-ripple'
      ripple.style.left = `${event.clientX}px`
      ripple.style.top = `${event.clientY}px`
      layer.appendChild(ripple)
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true })
    }

    document.addEventListener('pointerdown', draw)
    return () => {
      document.removeEventListener('pointerdown', draw)
      layer.remove()
    }
  }, [])
}
