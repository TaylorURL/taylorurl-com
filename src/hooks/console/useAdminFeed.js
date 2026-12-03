import { useCallback, useEffect, useState } from 'react'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { useToast } from '@hooks/chrome/useToast'
import { readEndpoint, writeEndpoint } from '../../services/console/ConsoleEndpointService'
import { useAlive } from './useAlive'
import { usePulse } from './usePulse'

const ADMIN_PATH = '/api/console-admin'

/** Re-read on a timer: sign-ups and new sites don't notify this screen. */
const PULSE_MS = 30_000

/** What a reader is told when the read behind the whole section does not land. */
const NO_READ = 'The accounts and sites could not be read. Try again in a moment.'

/** And when one of the four changes does not take. */
const NO_CHANGE = 'That change could not be saved. Try it again.'

/**
 * The admin accounts and sites from one read, and four changes. Each change re-reads, since a grant
 * moves rows on both sides. `acting` is the key of the row a change is in flight for.
 *
 * @param {{token: string|null, enabled: boolean}} options
 * @returns {{data: object|null, error: string|null, loading: boolean,
 *   acting: string|null, refresh: () => Promise<void>,
 *   act: (body: object, key: string) => Promise<boolean>}}
 */
export function useAdminFeed({ token, enabled }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [acting, setActing] = useState(null)
  const toast = useToast()
  const alive = useAlive()

  const load = useCallback(async () => {
    if (!token || !enabled) return
    try {
      const { response, payload } = await readEndpoint(token, `${ADMIN_PATH}?t=${Date.now()}`)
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

  // The same read again on a beat, held off while a change is in flight so
  // the beat cannot race the re-read the change itself ends on.
  usePulse(load, {
    enabled: Boolean(token) && enabled,
    intervalMs: PULSE_MS,
    holdWhile: Boolean(acting),
  })

  const act = useCallback(
    async (body, key) => {
      if (!token) return false
      setActing(key)
      try {
        const { response, payload } = await writeEndpoint(token, ADMIN_PATH, body)
        if (!response.ok) {
          if (alive.current) toast(faultFromResponse(response, payload, NO_CHANGE), 'error')
          return false
        }
        await load()
        return true
      } catch (cause) {
        if (alive.current) toast(faultMessage(cause, NO_CHANGE), 'error')
        return false
      } finally {
        if (alive.current) setActing(null)
      }
    },
    [token, load, toast, alive]
  )

  return { data, error, loading: !data && !error, acting, refresh: load, act }
}
