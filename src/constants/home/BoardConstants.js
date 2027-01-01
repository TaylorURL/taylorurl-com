import { CLIENT_PROJECTS } from '@constants/portfolio/PortfolioConstants'

const lowest = /*#__PURE__*/ Math.min(
  ...CLIENT_PROJECTS.map(project => (project.pagespeed ? project.pagespeed.mobile : 0))
)

/** The lowest phone score a client site holds, or null unless every one is measured at 90 or more. */
export const LOWEST_MOBILE_SPEED = lowest >= 90 ? lowest : null

/** What the one-time fee pays for. */
export const BUILD_WORK = [
  'Design and writing, from scratch',
  'Booking, orders and payment',
  'Ad tracking',
  'Domain and company email set up',
]

/** What the monthly pays for. */
export const MONTHLY_WORK = [
  'Hosting, backups and security',
  'Monthly work on how you show up in Google',
  'Changes to words, photos and pages',
  'An alert to me if anything breaks',
]
