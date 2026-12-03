// Shared so every shortcut is labelled and bound the same way on the console and marketing pages.

const TYPING = /^(?:INPUT|TEXTAREA|SELECT)$/

/** Whether a keypress target is a field being typed in; bare-key shortcuts check this first. */
export function isTyping(target) {
  if (!target) return false
  return Boolean(target.isContentEditable) || TYPING.test(target.tagName || '')
}
