import { INDUSTRY_DETAIL } from '../../constants/towns-and-trades/IndustryDetailConstants.js'

/**
 * @param {string} slug An industry slug from `@constants/towns-and-trades/IndustryConstants`.
 * @returns {object | null} The page copy for it, or null for a slug with none.
 */
export function industryCopyFor(slug) {
  return INDUSTRY_DETAIL[slug] || null
}
