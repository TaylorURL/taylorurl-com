import { PRICE_BOARD } from '@constants/home/PriceBoardConstants'
import { OFFERS } from '@constants/portfolio/ClientOfferConstants'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'

const ORDER = [...PRICE_BOARD.map(entry => entry.host), ...Object.keys(OFFERS)]

// A client with no entry yet goes last.
const rankOf = project => {
  const at = ORDER.indexOf(project.displayUrl)
  return at < 0 ? ORDER.length : at
}

/** Every site, the ones with a price on them first. */
export const LISTED_PROJECTS = [...PORTFOLIO_PROJECTS].sort((a, b) => rankOf(a) - rankOf(b))

/** What a visitor pays or does on a client's site, as `{ price, unit }`; undefined when none is written. */
export function offerOf(project) {
  return PRICE_BOARD.find(entry => entry.host === project.displayUrl) ?? OFFERS[project.displayUrl]
}

/** The site a case study hands over to, and the first again after the last. */
export function nextListed(slug) {
  const at = LISTED_PROJECTS.findIndex(project => project.slug === slug)
  return LISTED_PROJECTS[(at + 1) % LISTED_PROJECTS.length]
}
