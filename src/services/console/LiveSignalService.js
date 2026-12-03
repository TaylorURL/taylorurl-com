// A private per-site channel signals only that a visitor arrived, moved or left; details are read again from the collector.

// Wrapped because Safari throws when setTimeout or clearTimeout is called as a method of another object.
export const pageTimers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: id => clearTimeout(id),
}

export function liveTopic(siteId) {
  return `analytics:live:${siteId}`
}

/**
 * Listens on every site and calls onSignal once per burst, since one page change sends a leave and an arrival together.
 * @param {object} client - a Supabase client
 * @param {string[]} siteIds - the sites to listen on
 * @param {() => void} onSignal - called after each burst of signals settles
 * @param {{settleMs?: number, timers?: {set: Function, clear: Function}}} [options]
 * @returns {() => void} stops listening and leaves every channel
 */
export function listenForLive(client, siteIds, onSignal, options = {}) {
  const { settleMs = 300, timers = pageTimers } = options
  const ids = [...new Set(siteIds.filter(Boolean))].sort()
  if (!client?.channel || !ids.length) return () => {}

  let stopped = false
  let timer = null
  const channels = []

  const signalled = () => {
    if (stopped) return
    if (timer !== null) timers.clear(timer)
    timer = timers.set(() => {
      timer = null
      if (!stopped) onSignal()
    }, settleMs)
  }

  // Private channels need the session first; the client keeps it fresh only after its first use.
  const ready = Promise.resolve(client.realtime?.setAuth?.()).catch(() => undefined)

  ready.then(() => {
    if (stopped) return
    for (const id of ids) {
      const channel = client.channel(liveTopic(id), { config: { private: true } })
      channel.on('broadcast', { event: 'presence' }, signalled)
      channel.subscribe()
      channels.push(channel)
    }
  })

  return () => {
    stopped = true
    if (timer !== null) timers.clear(timer)
    timer = null
    for (const channel of channels.splice(0)) client.removeChannel(channel)
  }
}
