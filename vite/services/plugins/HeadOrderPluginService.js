// The bundler writes module tags after the document's own head tags, so the stylesheet would land behind them.
const STYLESHEET = /<link\b[^>]*\brel="stylesheet"[^>]*>/g
const FONT_PRELOAD = /<link\b[^>]*\bas="font"[^>]*>/g
const FIRST_SUBRESOURCE =
  /<script\b[^>]*\btype="module"[^>]*>|<link\b[^>]*\brel="modulepreload"[^>]*>|<link\b[^>]*\bas="font"[^>]*>/

// Moves the stylesheet, then font preloads, ahead of module scripts. The page cannot paint until the CSS arrives,
// and on a phone script bytes already in flight delay it. Only order changes; no tag is added or dropped.
function stylesheetFirst(html) {
  const headEnd = html.indexOf('</head>')
  if (headEnd < 0) return html

  const head = html.slice(0, headEnd)
  const sheets = head.match(STYLESHEET)
  if (!sheets) return html

  const faces = head.match(FONT_PRELOAD) || []
  const stripped = head.replace(STYLESHEET, '').replace(FONT_PRELOAD, '')
  const anchor = stripped.match(FIRST_SUBRESOURCE)
  if (!anchor) return html

  const at = anchor.index
  const hoisted = sheets.join('') + faces.join('')
  return stripped.slice(0, at) + hoisted + stripped.slice(at) + html.slice(headEnd)
}

// The console is set in Geist on a dark ground, everything else in Radio Canada Big on white.
const CONSOLE = /^\/console(\/|$)/

/** The head for one route: the fonts its first screen uses and the colour the browser's bar takes. */
export function headFor(head, route) {
  const signedIn = CONSOLE.test(route)
  const dropped = signedIn ? /radio-canada/ : /geist/
  const fonts = head.replace(FONT_PRELOAD, tag => (dropped.test(tag) ? '' : tag))
  return signedIn
    ? fonts.replace('name="theme-color" content="#ffffff"', 'name="theme-color" content="#141413"')
    : fonts
}

export default function headOrderPlugin() {
  return {
    name: 'taylorurl-head-order',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: stylesheetFirst,
    },
  }
}
