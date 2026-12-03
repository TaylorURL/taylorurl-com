/** Marks on one 24-unit grid and stroke weight; colour comes from the text, size from a class. */

export const LINE_MARK_SVG = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.25,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': 'true',
  focusable: 'false',
}

// Published brand glyphs, filled, on a 24-unit box. They take the surrounding text color.

export const BRAND_MARK_SVG = {
  viewBox: '0 0 24 24',
  fill: 'currentColor',
  stroke: 'none',
  'aria-hidden': 'true',
  focusable: 'false',
}

/**
 * Paths for Stripe through Uber Eats are from simple-icons (CC0-1.0); Microsoft is four squares.
 * Other products get no mark: a made-up stand-in would pass for a trademark.
 */

export const TOOL_MARK_SVG = {
  viewBox: '0 0 24 24',
  fill: 'currentColor',
  'aria-hidden': 'true',
  focusable: 'false',
}
