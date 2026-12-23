import { useEffect, useState } from 'react'

/**
 * Which part of a long page is being read: the one crossing a line a third of the way down.
 * @param {string[]} ids - Element ids, in page order. Keep the array itself stable between renders.
 * @returns {number} Its place in `ids`, or -1 above the first.
 */
export function useCurrentPart(ids) {
  const [current, setCurrent] = useState(-1)

  useEffect(() => {
    const parts = ids.map(id => document.getElementById(id))
    const read = () => {
      const line = window.innerHeight / 3
      setCurrent(parts.findLastIndex(part => part.getBoundingClientRect().top <= line))
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [ids])

  return current
}
