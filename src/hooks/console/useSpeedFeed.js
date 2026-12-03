import { useCallback, useEffect, useState } from 'react'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { useToast } from '@hooks/chrome/useToast'
import { readEndpoint, writeEndpoint } from '../../services/console/ConsoleEndpointService'
import { useAlive } from './useAlive'
import { usePulse } from './usePulse'

const SPEED_PATH = '/api/site-speed'

// One request per strategy: both in one call can run past the function's time limit and get killed.
const STRATEGIES = ['mobile', 'desktop']

// Readings change only when the daily sweep runs.
const PULSE_MS = 60_000

const NO_READ = 'The speed readings did not arrive. Try again in a moment.'

const NO_MEASURE = 'That measurement could not be finished. Try that site again.'

/**
 * The stored PageSpeed readings, and measure() to take a new one (about a minute per strategy).
 * A failed measurement only shows a toast, since the stored figures still stand.
 * @param {{token: string|null, enabled: boolean}} options
 * @returns {SpeedFeed}
 * @typedef {object} SpeedFeed
 * @property {object[]} sites
 * @property {string|null} error
 * @property {boolean} loading
 * @property {string|null} measuring
 * @property {() => Promise<void>} refresh
 * @property {(siteId: string) => Promise<boolean>} measure
 */
export function useSpeedFeed({ token, enabled }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [measuring, setMeasuring] = useState(null)
  const toast = useToast()
  const alive = useAlive()

  const load = useCallback(async () => {
    if (!token || !enabled) return
    try {
      const { response, payload } = await readEndpoint(token, `${SPEED_PATH}?t=${Date.now()}`)
      if (!alive.current) return
      if (!response.ok) {
        setError(faultFromResponse(response, payload, NO_READ))
        return
      }
      setData(payload)
      setError(null)
    } catch (cause) {
      if (alive.current) setError(faultMessage(cause, NO_READ))
    }
  }, [token, enabled, alive])

  useEffect(() => {
    load()
  }, [load])

  // Paused during a measurement, whose answer carries the whole table.
  usePulse(load, {
    enabled: Boolean(token) && enabled,
    intervalMs: PULSE_MS,
    holdWhile: Boolean(measuring),
  })

  const measure = useCallback(
    async siteId => {
      if (!token) return false
      setMeasuring(siteId)
      try {
        let table = null
        for (const strategy of STRATEGIES) {
          const { response, payload } = await writeEndpoint(token, SPEED_PATH, {
            site_id: siteId,
            strategy,
          })
          if (!alive.current) return false
          if (!response.ok) {
            // Keep the strategy that did land: it is already stored.
            if (table) {
              setData(table)
              setError(null)
            }
            toast(faultFromResponse(response, payload, NO_MEASURE), 'error')
            return false
          }
          table = payload
        }
        // A measurement answers with the whole table, so it clears any earlier read error.
        setData(table)
        setError(null)
        return true
      } catch (cause) {
        if (alive.current) toast(faultMessage(cause, NO_MEASURE), 'error')
        return false
      } finally {
        if (alive.current) setMeasuring(null)
      }
    },
    [token, toast, alive]
  )

  return {
    sites: data?.sites || [],
    error,
    loading: !data && !error,
    measuring,
    refresh: load,
    measure,
  }
}
