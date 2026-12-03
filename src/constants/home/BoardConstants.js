import { CLIENT_PROJECTS, PORTFOLIO_AVERAGES } from '@constants/portfolio/PortfolioConstants'
import { CLIENT_REVIEW_LIST, reviewSource } from '@constants/reputation/ReviewConstants'
import { BIO_NAME, BIO_TITLE } from '@lib/utils/mail/BioUtility.js'

/* Kept apart from `./parts` so that file exports only components, which lets the dev server hot-swap it. */

/** Who a reader is dealing with, as the bio every message already carries says it. */
export const PERSON = { name: BIO_NAME, title: BIO_TITLE }

/** Read off the portfolio so a stale literal never quotes a score it no longer holds. */
export const MOBILE_SPEED = PORTFOLIO_AVERAGES.mobile
export const DESKTOP_SPEED = PORTFOLIO_AVERAGES.desktop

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

/** Where a client site leads: its case study if it has one, the portfolio if not. */
export function workHref(project) {
  return project.hasStudy ? `/portfolio/${project.slug}` : '/portfolio'
}

/** The trade, as the first half of the portfolio's tagline names it. */
export function tradeOf(project) {
  return project.tagline.split('·')[0].trim()
}

/** The town, else the first part of the location, else a dash rather than a guess. */
export function townOf(project) {
  return project.town ?? project.location?.split(',')[0].trim() ?? '—'
}

/** A client's review by the site it was left about, with the network named. */
export function clientReview(host) {
  const review = CLIENT_REVIEW_LIST.find(entry => entry.displayUrl === host)
  return { ...review, network: reviewSource(review.source)?.label ?? '' }
}

/** Every held review with the named one first, so the home page opens on the chosen review. */
export function clientReviews(first) {
  const rest = CLIENT_REVIEW_LIST.filter(entry => entry.displayUrl !== first)
  return [first, ...rest.map(entry => entry.displayUrl)].map(host => clientReview(host))
}

/** The opening sentences of a quote, cut at the reviewer's own full stops. */
export function leadOf(quote, count = 1) {
  const sentences = quote.match(/[^.!?]+[.!?]+(?=\s|$)/g)
  return sentences ? sentences.slice(0, count).join('').trim() : quote
}
