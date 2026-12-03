import { useEffect, useState } from 'react'

// Shared so every shortcut is labelled and bound the same way on the console and marketing pages.

const TYPING = /^(?:INPUT|TEXTAREA|SELECT)$/

// Used at build time and on first render, so the two always match.
const ASSUMED = '⌘'

/**
 * The modifier glyph shown to the reader (handlers test `metaKey || ctrlKey`). "Ctrl " keeps its
 * space so `${label}K` reads. Checks `window`, not `navigator`: Node 21+ has a `navigator` that reports the build machine.
 */
function modifierLabel() {
  if (typeof window === 'undefined') return ASSUMED
  return /Mac|iPhone|iPad/.test(navigator.platform) ? ASSUMED : 'Ctrl '
}

/**
 * The modifier label for React. Returns the assumed glyph on first render to match the
 * prerendered markup (avoiding a hydration mismatch), then the real one after mount.
 */
export function useModifierLabel() {
  const [modifier, setModifier] = useState(ASSUMED)
  useEffect(() => setModifier(modifierLabel()), [])
  return modifier
}

/** Whether a keypress target is a field being typed in; bare-key shortcuts check this first. */
export function isTyping(target) {
  if (!target) return false
  return Boolean(target.isContentEditable) || TYPING.test(target.tagName || '')
}
