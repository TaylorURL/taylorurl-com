/**
 * Adds the studio's own and client domains to the exclusion list on load, so outreach never pitches a site the studio built.
 * Read from the portfolio, so a client added there is excluded right away.
 */

import { installOwnDomains } from 'chainwork/core/prospects/exclusions.js'
import { hostOf } from 'chainwork/core/prospects/platforms.js'
import { PORTFOLIO_PROJECTS } from '../../../../src/constants/portfolio/PortfolioConstants.js'

installOwnDomains([
  'taylorurl.com',
  'baytownwebdevelopment.com',
  'gettaylorurl.com',
  'baytownwebdesign.com',
  'lonestarsite.com',
  ...PORTFOLIO_PROJECTS.map(project => hostOf(project.displayUrl)),
])

export * from 'chainwork/core/prospects/exclusions.js'
