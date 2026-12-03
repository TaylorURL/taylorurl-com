import { useEffect, useRef } from 'react'

// A failure is usually a brief redeploy blip, so retry soon and back off.
const RETRY_MS = [3_000, 6_000, 15_000]

/**
 * Never sooner than the failed read took: a timed-out read retried fast piles work on a slow database.
 * @param {number[]} steps The cadence to take the step from.
 * @param {number} failures How many reads in a row have not landed.
 * @param {number} spent How long the one that just failed took.
 * @returns {number} The wait, in milliseconds.
 */
function waitAfterFailure(steps, failures, spent) {
  return Math.max(steps[Math.min(failures - 1, steps.length - 1)], spent)
}

/**
 * Re-runs a feed's read on a beat, after the feed's own first read.
 * Pauses while the tab is hidden and while holdWhile is true (a write in flight).
 * @param {() => Promise<unknown>} tick The feed's own read. Resolving false
 *   counts as a failure and brings the retry cadence; anything else is a beat.
 * @param {{enabled: boolean, intervalMs: number, holdWhile?: boolean}} options
 *   `holdWhile` skips beats - and the catch-up on returning to the tab -
 *   while a write is in flight.
 */
export function usePulse(tick, { enabled, intervalMs, holdWhile = false }) {
  const beat = useRef(tick)
  beat.current = tick
  const held = useRef(holdWhile)
  held.current = holdWhile
  const failures = useRef(0)

  useEffect(() => {
    if (!enabled || !intervalMs) return undefined
    let cancelled = false
    let timer = null

    const run = async () => {
      if (cancelled) return
      let ok = true
      let spent = 0
      if (document.visibilityState === 'visible' && !held.current) {
        const began = Date.now()
        ok = (await beat.current()) !== false
        spent = Date.now() - began
        failures.current = ok ? 0 : failures.current + 1
      }
      if (cancelled) return
      const wait = ok ? intervalMs : waitAfterFailure(RETRY_MS, failures.current, spent)
      timer = window.setTimeout(run, wait)
    }
    timer = window.setTimeout(run, intervalMs)

    const onVisible = () => {
      if (document.visibilityState === 'visible' && !held.current) beat.current()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, intervalMs])
}

/**
 * Makes a feed's first read (even in a hidden tab), then polls it; restarts when load changes.
 * failures is owned by the read, since refresh and tab-return call it too.
 * @param {() => Promise<boolean>} load The feed's read, resolving whether it landed.
 * @param {{enabled?: boolean, intervalMs: number, retryMs?: number[],
 *   failures: {current: number}}} options
 */
export function usePoll(load, { enabled = true, intervalMs, retryMs = RETRY_MS, failures }) {
  useEffect(() => {
    if (!enabled) return undefined
    let cancelled = false
    let first = true
    let timer = null

    const tick = async () => {
      if (cancelled) return
      let ok = true
      let spent = 0
      if (first || document.visibilityState === 'visible') {
        const began = Date.now()
        ok = await load()
        spent = Date.now() - began
      }
      first = false
      if (cancelled) return
      const wait = ok ? intervalMs : waitAfterFailure(retryMs, failures.current, spent)
      timer = window.setTimeout(tick, wait)
    }
    tick()

    const onVisible = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, intervalMs, retryMs, failures, load])
}
