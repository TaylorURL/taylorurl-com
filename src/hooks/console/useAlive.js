import { useEffect, useRef } from 'react'

/**
 * Whether the feed's section is still mounted; check it after every await before setting state.
 *
 * @returns {React.MutableRefObject<boolean>}
 */
export function useAlive() {
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  return alive
}
