/**
 * The browser tracker, served as JavaScript by analytics-tracker.
 *
 * It lives here rather than in each site's source so that every tracked site
 * runs the same version: a change ships by deploying this function, not by
 * editing and redeploying a dozen repositories. A site carries one script tag.
 *
 * __INGEST_URL__ is substituted when the script is served.
 *
 * A site may name paths it does not want counted, and the exceptions to them,
 * on the tag itself:
 *
 *   <script ... data-site="sa_..." data-ignore="/console,/login,!/console/status">
 *
 * The declaration belongs to the site rather than to this file, because the
 * tracker is shared: a private workspace on one site is an ordinary page on
 * the next, and a rule written here would apply to both.
 */
export const TRACKER_SOURCE = String.raw`
(function () {
  'use strict'

  var INGEST = '__INGEST_URL__'
  var HEARTBEAT_MS = 15000
  // Deliberately not 'sa_session': the vendored library this tracker replaces
  // used that key for a JSON object, and a visitor who has been to one of the
  // older sites still has it. Reading it as an id would send the whole object
  // as the session.
  var SESSION_KEY = 'sa_sid'
  var VISITOR_KEY = 'sa_vid'

  var tag = document.currentScript || document.querySelector('script[data-site]')
  var siteKey = tag && tag.getAttribute('data-site')
  if (!siteKey) return

  // The studio's own screenshot runs load every portfolio site once a day with
  // this marker on the address, from a rendering service that runs scripts
  // like any browser. Those loads are the studio looking at its own work, not
  // somebody visiting, and they were counted as a new visitor on every site
  // every day.
  if (/[?&]_capture=/.test(location.search || '')) return

  /** A path with its trailing slashes off, so /console and /console/ are one. */
  function bare(where) {
    return where.replace(/\/+$/, '') || '/'
  }

  /** Whether a path is the prefix itself, or something underneath it. */
  function under(where, prefix) {
    return Boolean(prefix) && (where === prefix || where.indexOf(prefix + '/') === 0)
  }

  // Paths this site does not want counted, and the exceptions that win over
  // them.
  //
  // The rule cannot live in the tracker, because one tracker serves every site
  // and a path that is a private workspace on one is an ordinary page on
  // another. So a site declares its own on the tag:
  //
  //   data-ignore="/console,/login,!/console/status"
  //
  // A path is ignored when it sits under an entry, unless it also sits under
  // one marked with a leading "!", which counts it. The exception wins because
  // it is the narrower of the two statements. A tag declaring nothing ignores
  // nothing, which is every site that has not asked for this.
  var ignore = []
  var counted = []
  var declared = (tag.getAttribute('data-ignore') || '').split(',')
  for (var d = 0; d < declared.length; d += 1) {
    var said = declared[d].replace(/^\s+|\s+$/g, '')
    if (!said) continue
    if (said.charAt(0) === '!') counted.push(bare(said.slice(1)))
    else ignore.push(bare(said))
  }

  function ignored(where) {
    var trimmed = bare(where)
    var k
    for (k = 0; k < counted.length; k += 1) {
      if (under(trimmed, counted[k])) return false
    }
    for (k = 0; k < ignore.length; k += 1) {
      if (under(trimmed, ignore[k])) return true
    }
    return false
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID()
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
    })
  }

  // Storage throws in private modes and when cookies are blocked. A visitor who
  // cannot be counted twice is still worth counting once, so every read and
  // write falls back to an in-memory value for the life of the page.
  var memory = {}
  function readStore(store, key) {
    try {
      return window[store].getItem(key)
    } catch (e) {
      return memory[key] || null
    }
  }
  function writeStore(store, key, value) {
    memory[key] = value
    try {
      window[store].setItem(key, value)
    } catch (e) {
      /* memory copy already holds it */
    }
  }

  // The session dies with the tab; the visitor id outlives it. That is the whole
  // difference between "three visits" and "three people", and it identifies
  // nobody — it is a random number that lasts until site data is cleared.
  var sessionId = readStore('sessionStorage', SESSION_KEY)
  var isFirstHit = !sessionId
  if (!sessionId) {
    sessionId = uuid()
    writeStore('sessionStorage', SESSION_KEY, sessionId)
  }

  var visitorId = readStore('localStorage', VISITOR_KEY)
  var isNewVisitor = !visitorId
  if (!visitorId) {
    visitorId = uuid()
    writeStore('localStorage', VISITOR_KEY, visitorId)
  }

  // This page load, as distinct from the tab. Two tabs opened from one another
  // share a session, and a site that loads a fresh page for every link sends
  // the next page's arrival and this one's goodbye together; the page id is
  // what lets a goodbye take off the page that sent it and nothing else.
  var pageId = uuid()

  function timezone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || null
    } catch (e) {
      return null
    }
  }

  function send(body) {
    var json = JSON.stringify(body)
    try {
      // text/plain keeps this a CORS-simple request, so no preflight delays the
      // hit and sendBeacon can still deliver it while the page is unloading.
      if (navigator.sendBeacon && navigator.sendBeacon(INGEST, new Blob([json], { type: 'text/plain' }))) {
        return
      }
    } catch (e) {
      /* fall through to fetch */
    }
    try {
      fetch(INGEST, { method: 'POST', body: json, headers: { 'Content-Type': 'text/plain' }, keepalive: true, mode: 'cors' })
    } catch (e) {
      /* a lost hit is not worth breaking the page over */
    }
  }

  function campaign() {
    var params
    try {
      params = new URLSearchParams(location.search)
    } catch (e) {
      return {}
    }
    return {
      utmSource: params.get('utm_source'),
      utmMedium: params.get('utm_medium'),
      utmCampaign: params.get('utm_campaign'),
      utmTerm: params.get('utm_term'),
      utmContent: params.get('utm_content'),
    }
  }

  var currentPath = null
  // Dwell counts the time a page was actually on screen, so a tab left open in
  // the background overnight does not report as twelve hours of reading.
  // visibleSince is the start of the current on-screen stretch, or 0 while
  // hidden; banked holds the stretches before it.
  var visibleSince = 0
  var banked = 0

  function path() {
    return (location.pathname || '/') + (location.hash || '')
  }

  function dwellSoFar() {
    return banked + (visibleSince ? Date.now() - visibleSince : 0)
  }

  function leave() {
    if (!currentPath) return
    var dwell = dwellSoFar()
    banked = 0
    visibleSince = 0
    // Under a second is a redirect or a mis-tap, not a page anyone read.
    if (dwell < 1000) return
    send({ type: 'pageleave', siteKey: siteKey, sessionId: sessionId, path: currentPath, dwellMs: dwell })
  }

  // An entry the tracker declined to file is owed to the next page it does
  // file. A visit that opens on an ignored path and walks out to a counted one
  // has an entry page; it is just not the one it opened on.
  var owedEntry = false

  function pageview(isEntry) {
    var next = path()
    // A router that replaces the query string alone has not changed the page.
    if (next === currentPath) return
    leave()

    // An ignored path stops the clock rather than starting one. Nothing is
    // sent for it, no beat names it, and leaving it reports no dwell: to the
    // collector the visitor is between pages for as long as they are on it.
    if (ignored(location.pathname || '/')) {
      owedEntry = owedEntry || !!isEntry
      // Walking from a counted page onto an ignored one takes the visitor out
      // of the live count now, rather than leaving them standing on the page
      // they left until its last beat runs out.
      if (currentPath) bye()
      currentPath = null
      banked = 0
      visibleSince = 0
      return
    }

    currentPath = next
    banked = 0
    visibleSince = document.visibilityState === 'hidden' ? 0 : Date.now()

    var entry = !!isEntry || owedEntry
    owedEntry = false

    var utm = campaign()
    send({
      type: 'pageview',
      siteKey: siteKey,
      sessionId: sessionId,
      visitorId: visitorId,
      pageId: pageId,
      isNewVisitor: isNewVisitor,
      isEntry: entry,
      path: next,
      referrer: document.referrer || null,
      userAgent: navigator.userAgent,
      timezone: timezone(),
      language: navigator.language || null,
      screenW: screen.width,
      screenH: screen.height,
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      utmSource: utm.utmSource,
      utmMedium: utm.utmMedium,
      utmCampaign: utm.utmCampaign,
      utmTerm: utm.utmTerm,
      utmContent: utm.utmContent,
    })
    // Only the session's first pageview is new — a second one is the same
    // person still here.
    isNewVisitor = false
  }

  // A tab that is open is a reader who is still here, whether or not it is the
  // window they are looking at this second. Reporting only the visible tab
  // meant somebody working in an application all morning vanished from the
  // count the moment they switched to their mail, which is most of a working
  // day for anybody who keeps a dashboard open beside their work.
  //
  // Dwell is unaffected: it is measured from the visible clock below and this
  // writes nothing but a last-seen.
  function heartbeat(back) {
    // Nothing beats for a page the pageview withheld: the beat carries the
    // path, so a session parked on an ignored page would name it here and
    // stand in the live view besides.
    if (!currentPath) return
    send({
      type: 'heartbeat',
      siteKey: siteKey,
      sessionId: sessionId,
      visitorId: visitorId,
      pageId: pageId,
      path: currentPath,
      timezone: timezone(),
      // A page that said goodbye and then came back from the back/forward
      // cache is here again. Any other beat from a page that has said goodbye
      // is one that was already on its way out, and does not bring it back.
      back: back === true,
    })
  }

  // The page is going: the live count drops it now rather than when its last
  // beat runs out. A page restored from the back/forward cache says so again
  // with a beat marked as a return, which puts it straight back.
  function bye() {
    send({ type: 'bye', siteKey: siteKey, sessionId: sessionId, pageId: pageId })
  }

  // Single-page routers change the URL without a navigation, so the History API
  // is where a pageview comes from on every site built in the last decade.
  function watchHistory() {
    var wrap = function (name) {
      var original = history[name]
      if (typeof original !== 'function') return
      history[name] = function () {
        var result = original.apply(this, arguments)
        // The router updates its own state in the same tick; read the URL after it.
        setTimeout(function () { pageview(false) }, 0)
        return result
      }
    }
    wrap('pushState')
    wrap('replaceState')
    addEventListener('popstate', function () { pageview(false) })
    addEventListener('hashchange', function () { pageview(false) })
  }

  pageview(isFirstHit)
  watchHistory()
  setInterval(function () { heartbeat(false) }, HEARTBEAT_MS)

  // pagehide covers the back/forward cache, which never fires unload; the
  // visibility check covers a tab switched away from and never returned to.
  addEventListener('pagehide', function () {
    var was = currentPath
    leave()
    if (was) bye()
  })
  addEventListener('pageshow', function (event) {
    if (event.persisted && currentPath) {
      visibleSince = document.visibilityState === 'hidden' ? 0 : Date.now()
      heartbeat(true)
    }
  })
  addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      // Bank the stretch and stop the clock, but hold the hit: the visitor may
      // come back to this same page, and one pageleave should cover the lot.
      banked = dwellSoFar()
      visibleSince = 0
      // One last report on the way out of view. A browser throttles a hidden
      // tab's timers and may stop them altogether, so the beat that would have
      // come next is not one to count on; this is the one that is certain to
      // land, and it is what the window is measured from if the rest stall.
      heartbeat()
    } else if (currentPath) {
      visibleSince = Date.now()
      // Back in view: say so at once. A hidden tab's beat may have been held
      // back long enough to lapse, and the reader is here now, not in fifteen
      // seconds.
      heartbeat()
    }
  })
})()
`
