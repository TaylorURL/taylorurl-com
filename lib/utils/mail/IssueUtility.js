/**
 * The blocks one side of the list is shown. Every renderer and count must use this
 * so the HTML and text parts agree. A block with no audience reaches both sides.
 *
 * @param {Array} body The issue's blocks.
 * @param {string|null} [audience] `CLIENT` or `PROSPECT`, or null for every block.
 * @returns {Array} The blocks that side is shown, in order.
 */
export function blocksFor(body, audience = null) {
  const blocks = Array.isArray(body) ? body : []
  if (!audience) return blocks
  return blocks.filter(block => {
    const side = typeof block?.audience === 'string' ? block.audience : ''
    return !side || side === audience
  })
}
