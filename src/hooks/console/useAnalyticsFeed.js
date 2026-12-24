import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { answerFor, NOTHING_HELD } from '../../utils/console/FeedStateUtility'
import { usePoll } from './usePulse'

const ANALYTICS_PATH = '/api/analytics'

/** What a reader is told when a read does not land. */
const NO_FIGURES = 'The traffic figures could not be read. Try again in a moment.'

/** And when the account is signed in but has not been given the figures. */
const REFUSED = 'This account cannot read the traffic figures.'

/**
 * Polls one analytics view while the tab is visible and keeps the last good data through a
 * failure. A changed query shows loading until its own answer arrives.
 * @param {object} options
 * @param {string} options.token - the session's access token; no request without one
 * @param {string} options.view - `live`, `live-history`, `overview`, or `site`
 * @param {object} [options.params] - extra query parameters for the view
 * @param {number} options.intervalMs - how often to re-read while visible
 * @param {boolean} [options.enabled] - false holds the poll without clearing data
 * @returns {AnalyticsFeed}
 * @typedef {object} AnalyticsFeed
 * @property {object|null} data
 * @property {string|null} error
 * @property {Date|null} fetchedAt
 * @property {boolean} loading
 * @property {() => Promise<boolean>} refresh
 * @property {boolean} rejected
 */
export function useAnalyticsFeed({ token, view, params, intervalMs, enabled = true }) {
  const [held, setHeld] = useState(NOTHING_HELD)
  const [failed, setFailed] = useState(NOTHING_HELD)
  const [rejected, setRejected] = useState(false)
  const [fetchedAt, setFetchedAt] = useState(null)
  const failures = useRef(0)
  // Only the newest read is filed, and a new one aborts the last,
  // so a slow old answer can't overwrite the new one.
  const latest = useRef(0)
  const inFlight = useRef(null)

  // The query string is the identity of this feed: a new site or window has to
  // restart the poll, but an object literal rebuilt on every render must not.
  const query = useMemo(() => {
    const search = new URLSearchParams({ view })
    for (const [key, value] of Object.entries(params || {})) {
      if (value === null || value === undefined || value === '') continue
      // An empty list means no scope and is left off.
      if (Array.isArray(value)) {
        if (value.length) search.set(key, value.join(','))
        continue
      }
      search.set(key, String(value))
    }
    return search.toString()
  }, [view, params])

  const load = useCallback(async () => {
    if (!token) return false
    inFlight.current?.abort()
    const controller = new AbortController()
    inFlight.current = controller
    const id = ++latest.current
    const superseded = () => id !== latest.current
    try {
      const response = await fetch(`${ANALYTICS_PATH}?${query}&t=${Date.now()}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      })
      if (superseded()) return true
      if (response.status === 401 || response.status === 403) {
        setRejected(true)
        setFailed({ key: query, value: REFUSED })
        return false
      }
      if (!response.ok) {
        // Thrown so the single catch below handles it.
        const payload = await response.json().catch(() => ({}))
        throw new Error(faultFromResponse(response, payload, NO_FIGURES))
      }
      const payload = await response.json()
      if (superseded()) return true
      failures.current = 0
      setRejected(false)
      setHeld({ key: query, value: payload })
      setFailed(NOTHING_HELD)
      setFetchedAt(new Date())
      return true
    } catch (cause) {
      // A read called off by a newer one, or overtaken while it was out, is not
      // a failure of this feed: the newer read is the one that answers.
      if (superseded()) return true
      failures.current += 1
      setFailed({ key: query, value: faultMessage(cause, NO_FIGURES) })
      return false
    }
  }, [token, query])

  useEffect(
    () => () => {
      latest.current += 1
      inFlight.current?.abort()
    },
    []
  )

  usePoll(load, { enabled: Boolean(token) && enabled, intervalMs, failures })

  // Read under the query it was filed with, so an earlier query's result never shows as this one's.
  const data = answerFor(held, query)
  const error = answerFor(failed, query)
  // Not loading with no session or when the caller holds it, or the signed-out board waits forever.
  const asked = Boolean(token) && enabled

  return { data, error, fetchedAt, loading: asked && !data && !error, refresh: load, rejected }
}
