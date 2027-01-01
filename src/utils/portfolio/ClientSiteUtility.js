import { CLIENT_PROJECTS } from '../../constants/portfolio/PortfolioConstants.js'

/** A client site by the hostname the portfolio files it under. */
export function clientSite(host) {
  return CLIENT_PROJECTS.find(project => project.displayUrl === host)
}
