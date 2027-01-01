import { PORTFOLIO_STUDIES } from '../../constants/portfolio/PortfolioStudyConstants.js'

/**
 * @param {string} slug Case study slug from the URL.
 * @returns {object | undefined} The entry that study belongs to, or undefined
 *   for a slug no entry carries.
 */
export function portfolioStudyBySlug(slug) {
  return PORTFOLIO_STUDIES.find(project => project.slug === slug)
}
