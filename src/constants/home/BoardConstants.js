import { CLIENT_PROJECTS } from '@constants/portfolio/PortfolioConstants'

const lowest = /*#__PURE__*/ Math.min(
  ...CLIENT_PROJECTS.map(project => (project.pagespeed ? project.pagespeed.mobile : 0))
)

/** The lowest phone score a client site holds, or null unless every one is measured at 90 or more. */
export const LOWEST_MOBILE_SPEED = lowest >= 90 ? lowest : null

/** What the monthly pays for, as the FAQ lists it. */
export const MONTHLY = [
  'Hosting and SSL',
  'Daily backups',
  'Security and software updates',
  'Search work every month',
  'Changes whenever you need them',
]

/** A client site by the hostname the portfolio files it under. */
export function clientSite(host) {
  return CLIENT_PROJECTS.find(project => project.displayUrl === host)
}
