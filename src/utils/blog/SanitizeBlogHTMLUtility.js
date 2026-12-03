import DOMPurify from 'dompurify'

/**
 * Sanitizes in-repo blog HTML. During prerender there is no DOM, so the trusted input passes
 * through unchanged and article bodies still reach crawlers.
 * @param {string} html - The raw blog block HTML to sanitize.
 * @returns {string} Sanitized HTML in the browser; the input unchanged in SSR.
 */
export function sanitizeBlogHtml(html) {
  return typeof DOMPurify.sanitize === 'function' ? DOMPurify.sanitize(html) : html
}
