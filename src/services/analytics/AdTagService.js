// Loads the Google and Meta tags late, and files one that is missing.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.

// Google's tag loads with `crossorigin` so its errors arrive whole. Meta's must not:
// its CDN sends no CORS header, so the pixel would be blocked silently.
var tags = [
  { src: 'https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%', cors: true },
  { src: 'https://connect.facebook.net/en_US/fbevents.js', cors: false },
]
// The two addresses above, so the reporter can tell these from tags the vendors add.
window.__siteTags = []
for (var t = 0; t < tags.length; t += 1) window.__siteTags.push(tags[t].src)
// Decides whether a tag failure is worth filing. Both failing means a blocker or no
// connection; one failing files, unless the reader left the page while it loaded.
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
var asked = {}
var answered = {}
function settle(src, arrived) {
  answered[src] = arrived
  var lost = []
  for (var k = 0; k < tags.length; k += 1) {
    if (!(tags[k].src in answered)) return
    if (!answered[tags[k].src]) lost.push(tags[k].src)
  }
  if (lost.length === tags.length) return
  for (var m = 0; m < lost.length; m += 1) {
    var when = asked[lost[m]]
    if (!when || when.away || offscreen() || departures !== when.left) {
      if (window.__reporter && window.__reporter.hold)
        window.__reporter.hold(
          'tag',
          'No answer from ' + lost[m].split('?')[0] + ', asked for across a page the reader left'
        )
      continue
    }
    if (window.__reporter && window.__reporter.file)
      window.__reporter.file('resource', 'Failed to load script: ' + lost[m])
  }
}
// Captures each tag's address; reading the loop variable would report the last tag for all.
function answers(src, arrived) {
  return function () {
    settle(src, arrived)
  }
}
// A proxy or antivirus answering for the vendor can make Google's CORS fetch fail alone.
// Asking again without CORS loads the tag anyway, with less detail in error reports.
function plainly(tag) {
  return function () {
    fetchTag(tag, false)
  }
}
function fetchTag(tag, cors) {
  // Records only the first ask, so the verdict covers the whole time the tag was loading.
  if (!(tag.src in asked)) asked[tag.src] = { left: departures, away: offscreen() }
  var node = document.createElement('script')
  node.async = true
  if (cors) node.crossOrigin = 'anonymous'
  node.src = tag.src
  node.addEventListener('load', answers(tag.src, true))
  node.addEventListener('error', cors ? plainly(tag) : answers(tag.src, false))
  document.head.appendChild(node)
}
var nudges = ['pointerdown', 'keydown', 'touchstart', 'scroll']
var SETTLE_MS = 10000
var fetched = false
function fetchTags() {
  if (fetched) return
  fetched = true
  for (var i = 0; i < nudges.length; i += 1) removeEventListener(nudges[i], fetchTags, true)
  for (var j = 0; j < tags.length; j += 1) fetchTag(tags[j], tags[j].cors)
}
// Loaded on first touch or after 10s, so the tags stay out of the speed rating window.
// Ad visits load at once: the click ID is on the landing URL, which the router replaces.
if (/[?&](gclid|gbraid|wbraid|gad_source|gad_campaignid)=/.test(location.search)) {
  fetchTags()
} else {
  addEventListener('load', function () {
    setTimeout(fetchTags, SETTLE_MS)
  })
}
for (var i = 0; i < nudges.length; i += 1) {
  addEventListener(nudges[i], fetchTags, { capture: true, once: true, passive: true })
}
