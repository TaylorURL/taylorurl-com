import { useSyncExternalStore } from 'react'

const still = () => () => {}

/**
 * What another page put in the link to this one. Empty in the prerendered page and while React
 * attaches to it, so both draw the same thing.
 * @param {string} name - The query parameter it arrives under.
 * @returns {string}
 */
export function useHandedOver(name) {
  return useSyncExternalStore(
    still,
    () => new URLSearchParams(window.location.search).get(name)?.trim() ?? '',
    () => ''
  )
}
