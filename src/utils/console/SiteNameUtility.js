import { PORTFOLIO_PROJECTS } from '../../constants/portfolio/PortfolioConstants.js'
import { bareDomain } from '../domains/DomainUtility.js'

const NAMES = new Map([
  ...PORTFOLIO_PROJECTS.map(project => [bareDomain(project.url), project.name]),
  ['taylorurl.com', 'TaylorURL'],
])

/** What a site's owner calls it, or its bare domain where no name is on file. */
export function siteName(host) {
  const bare = bareDomain(host)
  return NAMES.get(bare) ?? bare
}
