import { useCallback, useEffect, useState } from 'react'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { readEndpoint } from '../../services/console/ConsoleEndpointService'
import { useAlive } from './useAlive'
import { usePulse } from './usePulse'

const SERVER_FEED_PATH = '/api/server-feed'

// The server refreshes every 30 s, and load and temperature go stale within a minute.
const PULSE_MS = 20_000

const UNREACHABLE = 'The server could not be reached. This page keeps trying.'

/**
 * The Sunday Server's self-report, polled, keeping the last good reading through a failure.
 * Check fetchedAt for age, since a feed can answer fine and still be hours old.
 * @param {{token: string|null, enabled: boolean}} options
 * @returns {ServerFeed}
 * @typedef {object} ServerFeed
 * @property {object|null} server
 * @property {string|null} error
 * @property {Date|null} fetchedAt
 * @property {boolean} loading
 * @property {() => Promise<boolean>} refresh
 */
export function useServerFeed({ token, enabled }) {
  const [server, setServer] = useState(null)
  const [error, setError] = useState(null)
  const [fetchedAt, setFetchedAt] = useState(null)
  const alive = useAlive()

  const load = useCallback(async () => {
    if (!token) return false
    try {
      const { response, payload } = await readEndpoint(token, `${SERVER_FEED_PATH}?t=${Date.now()}`)
      if (!response.ok) throw new Error(faultFromResponse(response, payload, UNREACHABLE))
      // No routines array means something else answered, such as a relay error page.
      if (!Array.isArray(payload.routines)) throw new Error(UNREACHABLE)
      if (!alive.current) return true
      setServer(payload)
      setError(null)
      setFetchedAt(new Date())
      return true
    } catch (cause) {
      if (alive.current) setError(faultMessage(cause, UNREACHABLE))
      return false
    }
  }, [token, alive])

  useEffect(() => {
    if (!enabled || !token) return
    load()
  }, [enabled, token, load])

  usePulse(load, { enabled: Boolean(enabled && token), intervalMs: PULSE_MS })

  return { server, error, fetchedAt, loading: !server && !error, refresh: load }
}
