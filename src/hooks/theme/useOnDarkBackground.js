import { useCallback, useEffect, useState } from 'react'
import { useMotionValueEvent, useScroll } from 'framer-motion'

// Fired when a section swaps the background under the fixed chrome without the page moving.
const GROUND_CHANGE = 'taylorurl:ground-change'

// Call after the swap has finished painting.
export function announceGroundChange() {
  window.dispatchEvent(new Event(GROUND_CHANGE))
}

// For views loaded in their own chunk, which land after the bar last sampled the page.
export function useAnnounceGround() {
  useEffect(() => announceGroundChange(), [])
}

const DARK_LUMINANCE_THRESHOLD = 0.45

// color() values use 0-1 channels while rgb() uses 0-255; reading one as the other turns white into black.
function parseColor(value) {
  if (!value || value === 'transparent') return null
  const wide = value.startsWith('color(')
  const numbers = (wide ? value.slice(value.indexOf(' ') + 1) : value).match(/[\d.]+/g)
  if (!numbers || numbers.length < 3) return null
  const scale = wide ? 255 : 1
  const [r, g, b] = numbers.slice(0, 3).map(n => Number(n) * scale)
  return { r, g, b, alpha: numbers.length > 3 ? Number(numbers[3]) : 1 }
}

// Composites every layer front to back, since a top scrim alone would read as the page.
// Reads only the colour's alpha, not element opacity, so a fading-in section does not skew the answer.
function backgroundAtPoint(x, y, ignoreEls) {
  let r = 0
  let g = 0
  let b = 0
  let covered = 0
  for (const el of document.elementsFromPoint(x, y)) {
    if (ignoreEls.some(node => node && node.contains(el))) continue
    const colour = parseColor(window.getComputedStyle(el).backgroundColor)
    if (!colour || colour.alpha <= 0) continue
    const share = (1 - covered) * colour.alpha
    r += share * colour.r
    g += share * colour.g
    b += share * colour.b
    covered += share
    if (covered >= 0.995) break
  }
  // Whatever is left uncovered shows the white canvas.
  const rest = 1 - covered
  return (0.299 * (r + rest * 255) + 0.587 * (g + rest * 255) + 0.114 * (b + rest * 255)) / 255
}

/**
 * Whether the background behind a fixed overlay is dark, so the overlay can pick its text colour.
 * ignoreRefs are looked through, chiefly the overlay itself.
 * @param {{current: Element|null}} probeRef - The element whose centre is sampled.
 * @param {Array<{current: Element|null}>} [ignoreRefs] - Subtrees to look
 *   through rather than at.
 * @returns {boolean} Whether the ground behind the probe is dark.
 */
export function useOnDarkBackground(probeRef, ignoreRefs = []) {
  const [onDark, setOnDark] = useState(false)

  const check = useCallback(() => {
    const el = probeRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const ignoreNodes = ignoreRefs.map(ref => ref?.current).filter(Boolean)
    setOnDark(
      backgroundAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, ignoreNodes) <
        DARK_LUMINANCE_THRESHOLD
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [probeRef, ...ignoreRefs])

  // Rides the batched scroll value: sampling reads layout, too costly on every scroll event.
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', check)

  // GROUND_CHANGE covers backgrounds that change while the page sits still, such as the rotating homepage hero.
  useEffect(() => {
    check()
    window.addEventListener('resize', check, { passive: true })
    window.addEventListener(GROUND_CHANGE, check)
    return () => {
      window.removeEventListener('resize', check)
      window.removeEventListener(GROUND_CHANGE, check)
    }
  }, [check])

  return onDark
}
