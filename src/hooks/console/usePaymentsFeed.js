import { useCallback, useEffect, useState } from 'react'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { readEndpoint } from '../../services/console/ConsoleEndpointService'
import { useAlive } from './useAlive'
import { usePulse } from './usePulse'

const PAYMENTS_PATH = '/api/payments-admin'

/** Re-read on a timer, since charges happen outside the page. Slow, because each read walks Stripe. */
const PULSE_MS = 60_000

/** What a reader is told when the one read behind the section does not land. */
const NO_READ = 'The payments could not be read. Try again in a moment.'

/**
 * Every client's billing from Stripe, in one read so totals and rows can't disagree. Read-only on
 * purpose: money is changed in Stripe by a person.
 *
 * @param {{token: string|null, enabled: boolean}} options
 * @returns {{data: object|null, error: string|null, loading: boolean}}
 */
export function usePaymentsFeed({ token, enabled }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const alive = useAlive()

  const load = useCallback(async () => {
    if (!token || !enabled) return false
    try {
      const { response, payload } = await readEndpoint(token, `${PAYMENTS_PATH}?t=${Date.now()}`)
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
  }, [token, enabled, alive])

  useEffect(() => {
    load()
  }, [load])

  usePulse(load, { enabled: Boolean(token) && enabled, intervalMs: PULSE_MS })

  // Only the first read blanks to placeholders; later reads redraw over the figures on screen.
  return { data, error, loading: !data && !error }
}
