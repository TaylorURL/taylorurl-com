import { PORTFOLIO_PROJECTS } from '../../constants/portfolio/PortfolioConstants.js'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/**
 * Built from the parts, not `Date`: a bare date parses as UTC and would print a day early in Texas.
 *
 * @param {string} iso Date in `YYYY-MM-DD` form, as `pagespeed.measured` holds it.
 * @returns {string} e.g. `August 27, 2026`.
 */
export function formatMeasuredDate(iso) {
  const [year, month, day] = iso.split('-')
  return `${MONTHS[Number(month) - 1]} ${Number(day)}, ${year}`
}

/**
 * @param {string | null} trade Trade slug from `@constants/towns-and-trades/TradeConstants`.
 * @returns {Array<object>} Matching entries in portfolio order; empty when none match.
 */
export function portfolioProofFor(trade) {
  if (!trade) return []
  return PORTFOLIO_PROJECTS.filter(project => project.trades.includes(trade))
}

/**
 * Shared by the Portfolio view and the capture script so both agree on the path.
 *
 * @param {{ displayUrl: string }} project Entry from `PORTFOLIO_PROJECTS`.
 * @param {'desktop' | 'phone'} device Which of the two captures to point at.
 * @returns {string} Root-relative URL, e.g. `/portfolio/smyrnatools-com-desktop.webp`.
 */
export function portfolioPreviewSrc(project, device) {
  return `/portfolio/${project.displayUrl.replace(/\./g, '-')}-${device}.webp`
}
