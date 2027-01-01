import { PORTFOLIO_PROJECTS } from '../../constants/portfolio/PortfolioConstants.js'
import { AREAS, TOWN_PROFILES } from '../../constants/towns-and-trades/AreaConstants.js'

/**
 * @param {string} slug A path segment under `/areas`.
 * @returns {object | null} The town, or null for a slug no town answers to.
 */
export function areaBySlug(slug) {
  return AREAS.find(area => area.slug === slug) || null
}

/**
 * The client sites in a town, the profile's lead first, then entries that list the town in `alsoIn`.
 *
 * @param {string} name A town name.
 * @returns {Array<object>} Matching portfolio entries; empty when none.
 */
export function workInTown(name) {
  const featured = TOWN_PROFILES[name]?.client
  const here = project => project.town === name
  const reaches = project => project.alsoIn?.includes(name)
  const rank = project => (project.slug === featured ? 0 : here(project) ? 1 : 2)
  return PORTFOLIO_PROJECTS.filter(
    project => project.slug === featured || here(project) || reaches(project)
  ).sort((a, b) => rank(a) - rank(b))
}

/** The clients that trade in a town: `workInTown` without the ones that only reach it. */
export function clientsIn(name) {
  const featured = TOWN_PROFILES[name]?.client
  return workInTown(name).filter(project => project.town === name || project.slug === featured)
}

/**
 * The one site a town with no client leads with: a matching trade in a nearby named town, then a matching
 * trade anywhere, then a named town, then the best-scoring site.
 *
 * @param {object} area An entry from `AREAS`.
 * @returns {object | null} A portfolio entry, or null where there are none.
 */
export function workNear(area) {
  const clients = PORTFOLIO_PROJECTS.filter(project => project.town && project.kind === 'client')
  const named = new Set(TOWN_PROFILES[area.name]?.local?.nearby || [])
  const best = pool => [...pool].sort((a, b) => b.pagespeed.mobile - a.pagespeed.mobile)[0] || null

  const inTrade = clients.filter(project =>
    project.trades.some(trade => area.trades.includes(trade))
  )

  // A neighbouring town is represented by whatever its own page leads with,
  // so the two pages agree about what the work there is.
  const nextDoor = [...named].map(town => workInTown(town)[0]).filter(Boolean)

  return (
    best(inTrade.filter(project => named.has(project.town))) ||
    best(inTrade) ||
    best(nextDoor) ||
    best(clients)
  )
}
