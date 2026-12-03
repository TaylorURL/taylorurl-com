import { useEffect, useRef, useState } from 'react'
import { TICK_MS } from '@utils/tools/ProgressUtility'

/**
 * Milliseconds a reading has run. Counts off a clock, not the stages, so it keeps moving and shows the page is alive.
 * @param {boolean} running - Whether the reading is under way.
 * @returns {{ elapsed: number, restart: () => void }} `restart` sets the count
 *   back to nothing as a reading begins.
 */
export function useElapsed(running) {
  const [elapsed, setElapsed] = useState(0)
  const startedAt = useRef(0)

  useEffect(() => {
    if (!running) return undefined
    const tick = setInterval(() => setElapsed(Date.now() - startedAt.current), TICK_MS)
    return () => clearInterval(tick)
  }, [running])

  const restart = () => {
    startedAt.current = Date.now()
    setElapsed(0)
  }

  return { elapsed, restart }
}
