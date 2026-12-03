// Answers are held shorter than the poll interval, so no one sees stale figures. Failures are
// dropped at once. Callers must put the session in the key or one account's data reaches another.

/**
 * Wraps `read` so identical calls in flight or within `keptMs` share one result.
 * @param {number} keptMs How long a landed answer is reused; 0 or less shares only in-flight calls.
 */
export function coalesced(keptMs, read, { now = () => Date.now() } = {}) {
  const held = new Map()

  // Keys carry a session each, so without the sweep the map grows forever.
  const sweep = at => {
    for (const [key, sitting] of held) {
      if (at - sitting.at >= keptMs && sitting.settled) held.delete(key)
    }
  }

  return (key, ...args) => {
    const at = now()
    sweep(at)
    const sitting = held.get(key)
    // An in-flight entry is always joined, whatever the hold.
    if (sitting && (!sitting.settled || at - sitting.at < keptMs)) return sitting.read
    const entry = { at, settled: false, read: null }
    // Starts synchronously so a caller counting reads sees the one it just caused.
    let started
    try {
      started = Promise.resolve(read(...args))
    } catch (cause) {
      return Promise.reject(cause)
    }
    const reading = started.then(answer => {
      entry.settled = true
      entry.at = now()
      return answer
    })
    entry.read = reading
    held.set(key, entry)
    reading.catch(() => {
      if (held.get(key) === entry) held.delete(key)
    })
    return reading
  }
}
