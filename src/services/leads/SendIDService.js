/**
 * One id for each message, kept until that message is confirmed sent, so another try after a lost
 * answer names the same message and is not mailed twice. The same words after a confirmed send get
 * a new id.
 * @returns {{idFor: (words: string) => string|null, sent: (words: string) => void}}
 */
export function sendIDs() {
  const held = new Map()
  return {
    idFor(words) {
      // Older browsers have no randomUUID; the message then goes without an id.
      if (!held.has(words)) held.set(words, globalThis.crypto?.randomUUID?.() ?? null)
      return held.get(words)
    },
    sent(words) {
      held.delete(words)
    },
  }
}
