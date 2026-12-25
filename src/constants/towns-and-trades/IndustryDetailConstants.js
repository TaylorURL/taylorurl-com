import { AUTOMOTIVE_DETAIL } from './IndustryDetailAutomotiveConstants.js'
import { FOOD_DETAIL } from './IndustryDetailFoodConstants.js'
import { HOME_DETAIL } from './IndustryDetailHomeConstants.js'
import { PERSONAL_DETAIL } from './IndustryDetailPersonalConstants.js'
import { PROFESSIONAL_DETAIL } from './IndustryDetailProfessionalConstants.js'

/**
 * Page copy keyed by industry slug; names, icons, needs and tools live in TradeConstants.
 * The groups are the ones IndustryConstants lays out, in its order.
 */
const DETAIL = {
  ...HOME_DETAIL,
  ...AUTOMOTIVE_DETAIL,
  ...PERSONAL_DETAIL,
  ...PROFESSIONAL_DETAIL,
  ...FOOD_DETAIL,
}

/**
 * @param {string} slug An industry slug from `@constants/towns-and-trades/IndustryConstants`.
 * @returns {object | null} The page copy for it, or null for a slug with none.
 */
export function industryCopyFor(slug) {
  return DETAIL[slug] || null
}

export const INDUSTRY_DETAIL = DETAIL
