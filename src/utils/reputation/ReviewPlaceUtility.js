import { PORTFOLIO_PROJECTS } from '../../constants/portfolio/PortfolioConstants.js'

/** City from the portfolio entry, or the tagline's sector for a product with no city. */
export function reviewPlace(displayUrl) {
  const project = PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === displayUrl)
  const town = project?.town ?? project?.location?.split(',')[0].trim()
  if (town) return town
  return String(project?.tagline ?? '')
    .split('·')[0]
    .trim()
}
