import { useCallback, useEffect, useState } from 'react'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { readEndpoint } from '../../services/console/ConsoleEndpointService'
import { useAlive } from './useAlive'
import { usePulse } from './usePulse'

const FUNNEL_PATH = '/api/previews-admin'

// Slow beat: the read walks every preview ever sent.
const PULSE_MS = 5 * 60_000

const NO_READ = 'The preview results could not be read. Try again in a moment.'

/**
 * Read-only preview funnel for the Call List: sent, opened, visited and replied, by layout and week.
 * @param {{token: string|null}} options
 * @returns {{data: object|null, error: string|null, loading: boolean}}
 */
export function usePreviewFunnel({ token }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const alive = useAlive()

  const load = useCallback(async () => {
    if (!token) return false
    try {
      const { response, payload } = await readEndpoint(token, `${FUNNEL_PATH}?t=${Date.now()}`)
      if (!alive.current) return false
      if (!response.ok) {
        setError(faultFromResponse(response, payload, NO_READ))
        return false
      }
      setData(payload)
      setError(null)
      return true
    } catch (cause) {
      if (alive.current) setError(faultMessage(cause, NO_READ))
      return false
    }
  }, [token, alive])

  useEffect(() => {
    load()
  }, [load])

  usePulse(load, { enabled: Boolean(token), intervalMs: PULSE_MS })

  // Later beats redraw figures in place instead of blanking them.
  return { data, error, loading: !data && !error }
}
