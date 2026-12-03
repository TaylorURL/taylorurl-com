import { useOutletContext } from 'react-router-dom'

/**
 * The shell's feeds and scope. `siteIds` is empty for every site; `siteId` is the one site, or null
 * unless exactly one is in scope; `inScope` is the site rows the scope covers.
 *
 * @returns {object} the shell's feeds and scope
 */
export function useConsole() {
  return useOutletContext()
}
