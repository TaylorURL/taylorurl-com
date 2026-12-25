// Tells an element whose failed load costs nothing, or is still being retried, from a lost one.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.

// The browser can skip preload and prefetch hints, which fires `error` with nothing lost.
// The real request reports for itself. A link that is also a stylesheet still reports.
var speculativeRels = [
  'preload',
  'modulepreload',
  'prefetch',
  'prerender',
  'preconnect',
  'dns-prefetch',
]
export function speculative(target) {
  if (!target || target.tagName !== 'LINK') return false
  var rel = String(target.getAttribute('rel') || '')
    .toLowerCase()
    .split(/\s+/)
  var tokens = 0
  for (var i = 0; i < rel.length; i += 1) {
    if (!rel[i]) continue
    tokens += 1
    var known = false
    for (var j = 0; j < speculativeRels.length; j += 1) {
      if (rel[i] === speculativeRels[j]) known = true
    }
    if (!known) return false
  }
  return tokens > 0
}
// True while other code will still retry this element: the stylesheet recovery, an image's
// `data-retry`, or the tracker's `data-tracker`. That code reports if it finally fails.
export function recovering(target) {
  if (!target) return false
  if (target.tagName === 'IMG') return target.hasAttribute('data-retry')
  if (target.tagName === 'SCRIPT')
    return typeof window.__trackerLost === 'function' && target.hasAttribute('data-tracker')
  if (target.tagName !== 'LINK') return false
  if (typeof window.__sheetLost !== 'function') return false
  if (target.hasAttribute('data-sheet')) return true
  return String(target.getAttribute('onerror') || '').indexOf('__sheetLost') === 0
}
