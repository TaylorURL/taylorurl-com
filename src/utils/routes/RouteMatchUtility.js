import { matchRoutes } from 'react-router-dom'
import { MATCH_TREE } from '../../constants/routes/RouteConstants.js'

/**
 * @param {string} pathname - Route path, e.g. `/console/status`.
 * @returns {string[]} Keys of every view the path mounts, outermost first.
 */
export function matchViewKeys(pathname) {
  return (matchRoutes(MATCH_TREE, pathname) || []).map(match => match.route.key).filter(Boolean)
}
