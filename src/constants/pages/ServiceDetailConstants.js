import { ALL_SERVICES } from '@constants/pages/ServiceConstants'
import { SERVICE_PAGES as TAYLORWEBSITE_PAGES } from '../taylorwebsite/TaylorwebsiteServiceDetailConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { SOFTWARE_DETAIL } from './ServiceDetailSoftwareConstants.js'
import { WEBSITE_DETAIL } from './ServiceDetailWebsiteConstants.js'

// How an owner would put it, by service slug.
const SAID = {
  'new-website': 'I need a website.',
  redesign: 'My site looks ten years old.',
  'online-tools': 'Let people book online.',
  'business-email': 'I want email at my own name.',
  'ad-tracking': 'Which ad made the phone ring?',
  seo: 'Get me found on Google.',
  care: 'Keep it running for me.',
  'mobile-apps': 'We need a phone app.',
  'desktop-apps': 'The office needs its own software.',
  automation: 'I’m typing the same thing twice.',
  'ai-integration': 'Could AI answer the easy ones?',
}

/** A service with, where the shared view renders it, its page. */
const attach = service => ({
  ...service,
  said: SAID[service.slug],
  ...WEBSITE_DETAIL[service.slug],
  ...SOFTWARE_DETAIL[service.slug],
})

/**
 * The studio quotes each project, so its pages publish no offer; the subsidiary prices on the page.
 * The studio pages are built inside the branch: a top-level const with `.map()` is kept by the bundler even when unused.
 */
export const SERVICE_PAGES = IS_SECOND_SITE ? TAYLORWEBSITE_PAGES : ALL_SERVICES.map(attach)

/**
 * @param {string} slug - Last segment of a service page's path.
 * @returns {object|null} The service and its page content, or null for a slug
 *   no service carries.
 */
export function servicePage(slug) {
  return SERVICE_PAGES.find(page => page.slug === slug) || null
}

/**
 * The `related` slugs in order, or every other service when none are named. Three at most.
 * @param {string} slug - The current page, never returned.
 * @param {string[]} [named]
 * @returns {object[]} Service cards.
 */
export function relatedServices(slug, named) {
  const picked = named
    ? named.map(servicePage).filter(Boolean)
    : SERVICE_PAGES.filter(page => page.slug !== slug)
  return picked.filter(page => page.slug !== slug).slice(0, 3)
}
