import { useCallback, useRef, useState } from 'react'
import { usePoll } from './usePulse'

const STATUS_FEED_PATH = '/api/status-feed'
const POLL_MS = 30_000
// A failure is usually a brief restart, so retry soon and back off.
const RETRY_MS = [3_000, 5_000, 10_000]

/**
 * Status page feed: polls while the tab is visible and keeps the last good data through a failed read.
 * Browser only; the prerender shows the loading shell.
 */
export function useStatusFeed() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [fetchedAt, setFetchedAt] = useState(null)
  const failures = useRef(0)

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${STATUS_FEED_PATH}?t=${Date.now()}`, { cache: 'no-store' })
      if (!response.ok) throw new Error(`feed answered ${response.status}`)
      const payload = await response.json()
      if (!Array.isArray(payload.sites)) throw new Error('feed shape')
      failures.current = 0
      setData(payload)
      setError(null)
      setFetchedAt(new Date())
      return true
    } catch (cause) {
      failures.current += 1
      setError(cause)
      return false
    }
  }, [])

  usePoll(load, { intervalMs: POLL_MS, retryMs: RETRY_MS, failures })

  return { data, error, fetchedAt, loading: !data && !error, refresh: load }
}
