/**
 * Kept apart from PortfolioConstants, which every page loads, so the study text only
 * downloads with the lazy CaseStudy view. Joined on `slug`; PortfolioConstants.Split.test.js checks both halves match.
 */
import { PORTFOLIO_PROJECTS } from './PortfolioConstants.js'
import { CONSUMER_STUDIES } from './PortfolioStudyConsumerConstants.js'
import { INDUSTRIAL_STUDIES } from './PortfolioStudyIndustrialConstants.js'

const STUDY_BODIES = { ...INDUSTRIAL_STUDIES, ...CONSUMER_STUDIES }

/** Decides which `/portfolio/:slug` pages the build makes. */
export const PORTFOLIO_STUDIES = PORTFOLIO_PROJECTS.filter(project => project.hasStudy).map(
  project => ({ ...project, study: STUDY_BODIES[project.slug] })
)

/**
 * @param {string} slug Case study slug from the URL.
 * @returns {object | undefined} The entry that study belongs to, or undefined
 *   for a slug no entry carries.
 */
export function portfolioStudyBySlug(slug) {
  return PORTFOLIO_STUDIES.find(project => project.slug === slug)
}
