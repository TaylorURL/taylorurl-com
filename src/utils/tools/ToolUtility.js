import { TOOLS_INDEX } from '../../constants/pages/ToolConstants.js'

/**
 * @param {string | undefined} slug - Slug from the route.
 * @returns {object | null} The tool, or null when the URL names none of them.
 */
export function toolBySlug(slug) {
  return TOOLS_INDEX.find(tool => tool.slug === slug) || null
}
