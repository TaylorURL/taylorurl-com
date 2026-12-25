// Asks again for a traffic tracker that did not load.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.
/* eslint no-empty: ["error", { "allowEmptyCatch": true }], no-unused-vars: ["error", { "caughtErrors": "none" }] */

// Retries the tracker and decides whether its failure is worth filing, once all tries have
// answered. Worded like the reporter's resource branch, so the reports group.
var departures = 0
function offscreen() {
  return document.visibilityState === 'hidden'
}
addEventListener('pagehide', function () {
  departures += 1
})
document.addEventListener('visibilitychange', function () {
  if (offscreen()) departures += 1
})
// Taken before the tag is requested, since the page may leave and return before it fails.
var asked = { left: departures, away: offscreen() }
var asks = 0
// The first failing address, so the filed message doesn't change with later tries.
var address = ''
// The same file from this site's origin; `vercel.json` rewrites this path to the tracker.
// Same-origin, its status can be read, so a blocked script can be told from a missing file.
var firstParty = '/site/measure.js'
function stayed() {
  return !asked.away && !offscreen() && departures === asked.left
}
window.__trackerLost = function (node) {
  if (!address) address = node.src
  var src = address
  asks += 1
  // If the reader left, nothing more is asked: no answer was possible and no one is there.
  if (!stayed()) {
    if (window.__reporter && window.__reporter.hold)
      window.__reporter.hold(
        'tag',
        'No answer from ' + src.split('?')[0] + ', asked for across a page the reader left'
      )
    return
  }
  if (asks < 3) {
    var retry = document.createElement('script')
    retry.async = true
    // Marked so the reporter holds this try too. Not counted down: there is only one retry.
    retry.setAttribute('data-tracker', '')
    // The tracker configures itself from its own element's attributes, so all are copied.
    for (var i = 0; i < node.attributes.length; i += 1) {
      var carried = node.attributes[i]
      if (carried.name.indexOf('data-') === 0) retry.setAttribute(carried.name, carried.value)
    }
    retry.addEventListener('error', function () {
      window.__trackerLost(retry)
    })
    // No `crossOrigin`. The second try is the same address for proxies that reject
    // CORS; the third is this site's origin, for readers who block the host.
    retry.src = asks === 1 ? src : firstParty
    document.head.appendChild(retry)
    return
  }
  // After three failed tries, a plain request to the same-origin copy decides:
  // an error or non-script reply is filed as missing; a 200 means it is blocked.
  function file() {
    if (window.__reporter && window.__reporter.file)
      window.__reporter.file('resource', 'Failed to load script: ' + src)
  }
  function refusing(why) {
    if (window.__reporter && window.__reporter.hold)
      window.__reporter.hold('tag', 'No answer from ' + src.split('?')[0] + ', ' + why)
  }
  var plain = null
  try {
    if (window.__reporter && window.__reporter.plain)
      plain = window.__reporter.plain(firstParty, { cache: 'no-store' })
  } catch (ignored) {
    plain = null
  }
  // With no plain request available, it files as it would have without this check.
  if (!plain || typeof plain.then !== 'function') {
    file()
    return
  }
  plain.then(
    function (answer) {
      var type = ''
      try {
        type = (answer && answer.headers && answer.headers.get('content-type')) || ''
      } catch (ignored) {
        type = ''
      }
      // Checks the content type too: unknown paths return the app's HTML with a 200.
      if (!answer || answer.ok !== true || String(type).indexOf('javascript') < 0) {
        file()
        return
      }
      refusing(
        'served by this site at ' +
          firstParty +
          ' and refused on every script ask, so this browser is not running it'
      )
    },
    function () {
      refusing('refused on every ask, including a plain one that never got an answer')
    }
  )
}
