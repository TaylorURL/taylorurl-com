import { NEAREST, ALSO } from '../../constants/towns-and-trades/NearestWorkConstants.js'

/** Portfolio slugs for a trade; empty for one with a client. */
export function nearestWork(trade) {
  return NEAREST[trade] ?? []
}

/** Portfolio slugs a trade's page names under its pictures; empty for one with a client. */
export function alsoLive(trade) {
  return ALSO[trade] ?? []
}
