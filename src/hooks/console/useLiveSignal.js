import { useEffect, useRef } from 'react'
import { supabase } from '@services/supabase/SupabaseService'
import { listenForLive } from '../../services/console/LiveSignalService'

/**
 * Re-reads the live view when the collector signals a visitor change. The poll stays underneath to
 * catch visitors who leave silently and to cover a dropped socket.
 *
 * @param {{siteIds: string[], enabled: boolean, onSignal: () => void}} options
 */
export function useLiveSignal({ siteIds, enabled, onSignal }) {
  const latest = useRef(onSignal)
  latest.current = onSignal
  const key = enabled ? [...new Set(siteIds.filter(Boolean))].sort().join(',') : ''

  useEffect(() => {
    if (!key) return undefined
    return listenForLive(supabase, key.split(','), () => latest.current())
  }, [key])
}
