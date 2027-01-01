import { useEffect, useState } from 'react'

/** A clock that ticks, so "3 min ago" does not sit there saying "just now". */
export function useNow(intervalMs) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
