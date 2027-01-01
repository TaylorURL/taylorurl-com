import { PORTFOLIO_PROJECTS } from '../../constants/portfolio/PortfolioConstants.js'

const projectAt = host => PORTFOLIO_PROJECTS.find(project => project.displayUrl === host)

export const placed = stops =>
  stops
    .map(({ host, ...stop }) => ({ ...stop, project: projectAt(host) }))
    .filter(stop => stop.project)
