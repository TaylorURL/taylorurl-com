import { useCallback, useEffect, useMemo, useState } from 'react'
import { readEndpoint } from '../../services/console/ConsoleEndpointService'
import { needsOf, waitingLeads } from '../../utils/console/NeedsUtility'
import { useAlive } from './useAlive'
import { usePulse } from './usePulse'

// The payments read walks Stripe, so this runs far slower than the sections' own reads.
const PULSE_MS = 180_000

const PATHS = {
  inbox: '/api/leads-admin',
  payments: '/api/payments-admin',
  status: '/api/status-feed',
  server: '/api/server-feed',
}

/**
 * What is waiting on the studio, gathered from the four places it can come from. One that does not
 * answer keeps its last reading and is named in `missing`, so its silence is not taken for calm.
 * @param {{token: string|null, enabled: boolean}} options
 */
export function useNeedsFeed({ token, enabled }) {
  const [held, setHeld] = useState({})
  const [failed, setFailed] = useState({})
  const alive = useAlive()
  const on = Boolean(token) && enabled

  const load = useCallback(async () => {
    if (!on) return false
    const landed = await Promise.all(
      Object.entries(PATHS).map(async ([name, path]) => {
        let payload = null
        try {
          const answer = await readEndpoint(token, `${path}?t=${Date.now()}`)
          if (answer.response.ok) payload = answer.payload
        } catch {
          // A dropped request is the same as a refusal here: the part is named as missing.
        }
        if (!alive.current) return true
        if (payload) setHeld(current => ({ ...current, [name]: payload }))
        setFailed(current => ({ ...current, [name]: !payload }))
        return Boolean(payload)
      })
    )
    return landed.some(Boolean)
  }, [on, token, alive])

  useEffect(() => {
    load()
  }, [load])

  usePulse(load, { enabled: on, intervalMs: PULSE_MS })

  return useMemo(() => {
    const settled = name => Boolean(held[name]) || failed[name] === true
    const missing = Object.keys(PATHS).filter(name => failed[name] && !held[name])
    return {
      items: needsOf({
        leads: held.inbox?.leads,
        clients: held.payments?.clients,
        sites: held.status?.sites,
        routines: held.server?.routines,
      }),
      counts: {
        inbox: waitingLeads(held.inbox?.leads).length,
        payments: (held.payments?.clients || []).filter(one => one.troubles?.length).length,
      },
      payments: held.payments ?? null,
      missing,
      loading: on && !Object.keys(PATHS).every(settled),
      paymentsLoading: on && !settled('payments'),
    }
  }, [held, failed, on])
}
