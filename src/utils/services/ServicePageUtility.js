import { SERVICE_PAGES } from '../../constants/pages/ServiceDetailConstants.js'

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
