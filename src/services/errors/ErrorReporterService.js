// Files the errors a visitor meets with the collector, and holds what is not the site's fault.
// PageScriptPluginService.js writes this into the page as typed, so only syntax old engines parse goes here.
// Each import sits where its text lands in the page.
/* eslint no-empty: ["error", { "allowEmptyCatch": true }], no-unused-vars: ["error", { "caughtErrors": "none" }] */

// The shared error collector. The old Supabase function here silently dropped every report,
// so check this endpoint before trusting a quiet night.
var endpoint = 'https://sunday.tail1f78d7.ts.net/report'
var site = '%SITE_ERROR_LABEL%'
var sent = 0
// Read before the app mounts: the router changes `location`, but stack frames use this.
var documentUrl = String(location.href).split('#')[0]
// Errors are reported first and then hidden from the visitor's console.
var loud = false
var held = []
// Which endpoints have already answered that they ran out of time. The
// first one is not a fault; a second from the same place is.
var slow = {}
try {
  if (location.search.indexOf('console=on') > -1) localStorage.setItem('reporter-console', '1')
  if (location.search.indexOf('console=off') > -1) localStorage.removeItem('reporter-console')
  loud = localStorage.getItem('reporter-console') === '1'
} catch (ignored) {}
import { describe } from '../../utils/errors/ErrorTextUtility.js'
import {
  evaluatedScriptOnly,
  extensionApiOnly,
  extensionOnly,
  hostBridgeOnly,
  injectedScriptOnly,
} from '../../utils/errors/StackOriginUtility.js'
// Removes the frame added by the `fetch` wrapper below, so a failed fetch from foreign code
// isn't blamed on the site. Matches this document's URL and the wrapper's name together.
function withoutOwnFetch(stack) {
  var lines = String(stack || '').split('\n')
  var kept = []
  for (var i = 0; i < lines.length; i += 1) {
    if (lines[i].indexOf(documentUrl) > -1 && /(?:^|[\s.@(])fetch[\s@(]/.test(lines[i])) continue
    kept.push(lines[i])
  }
  return kept.join('\n')
}
import { muted, opaqueHosts } from '../../utils/errors/MutedErrorUtility.js'
import { callerFrames, causeChain, loggedStack } from '../../utils/errors/StackFrameUtility.js'
import {
  buildProbe,
  chatProbe,
  marketingBeacon,
  siteTag,
} from '../../utils/errors/RequestAddressUtility.js'
// Reports go through a worker while the page is alive, since a failed page request logs to
// the console.
var unloading = false
var worker = null
var workerFailed = false
function transport() {
  if (worker || workerFailed) return worker
  try {
    var source =
      "self.onmessage=function(e){fetch(e.data.endpoint,{method:'POST',body:e.data.body}).then(function(){},function(){})}"
    worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })))
  } catch (ignored) {
    workerFailed = true
  }
  return worker
}
function send(body) {
  // On the way out the worker dies with the page, and the console goes
  // with it, so the beacon's survival is worth more than its silence.
  if (!unloading) {
    var channel = transport()
    if (channel) {
      channel.postMessage({ endpoint: endpoint, body: body })
      return
    }
  }
  if (navigator.sendBeacon) {
    navigator.sendBeacon(endpoint, body)
  } else {
    fetch(endpoint, { method: 'POST', body: body, keepalive: true }).catch(function () {})
  }
}
// Counts times the page was hidden or unloaded, so a request can tell whether the page
// stayed on screen throughout. `unloading` alone is already reset by the time it fails.
var departures = 0
function offscreen() {
  return document.visibilityState === 'hidden'
}
addEventListener('pagehide', function () {
  unloading = true
  departures += 1
})
// A page restored from the back/forward cache is alive again.
addEventListener('pageshow', function () {
  unloading = false
})
// iOS suspends a hidden page without `pagehide` and kills its requests, so hiding counts.
document.addEventListener('visibilitychange', function () {
  if (offscreen()) departures += 1
})
// Everything swallowed stays readable on the page itself, so a live
// console with the flag off still answers what happened.
function hold(kind, message, stack) {
  if (held.length < 50)
    held.push({ kind: kind, message: String(message), stack: String(stack || '') })
}
window.__reporter = {
  held: held,
  replay: function () {
    return held.slice()
  },
  // For the tag loader only: it files here once both tags have answered.
  file: function (kind, message) {
    report(kind, message, '')
  },
  // For the tag loader: a failure it chose not to file still shows in the live console.
  hold: function (kind, message) {
    hold(kind, message, '')
  },
  // A plain no-cors request: it fails only if no answer came, which tells a blocked host
  // from a missing file. Unwrapped, so its own failure isn't filed. `null` without `fetch`.
  plain: function (address, options) {
    if (typeof originalFetch !== 'function') return null
    return originalFetch.call(window, address, options)
  },
  // Departure tracking for `import()`, which skips the fetch wrapper. lazyWithRetry uses it
  // to tell a torn-down page from a deleted chunk; the error text is the same.
  left: function () {
    return departures
  },
  away: offscreen,
  // Whether the page is unloading right now. Chrome can unload with `visibilityState` still
  // `visible`, so this reads the `pagehide` flag instead.
  leaving: function () {
    return unloading
  },
}
// Strips the `?retry=` number the site adds to its own URLs. Reports group by message,
// and a fresh number each time would split one fault into many.
function settled(text) {
  return String(text).replace(/https?:\/\/[^\s'"<>)]+/gi, function (address) {
    if (address.indexOf('retry=') < 0) return address
    try {
      var parsed = new URL(address, location.href)
      if (parsed.origin !== location.origin) return address
      parsed.searchParams.delete('retry')
      return parsed.href
    } catch (ignored) {
      return address
    }
  })
}
function report(kind, message, stack) {
  // The console keeps the raw text; the collector gets it without the retry number.
  hold(kind, message, stack)
  if (sent >= 10) return // a page stuck in an error loop stops at ten
  // Judged without the reporter's own frame, but sent whole.
  var judged = withoutOwnFetch(stack)
  if (extensionOnly(judged)) return
  if (extensionApiOnly(message, judged)) return
  if (hostBridgeOnly(message, judged)) return
  if (injectedScriptOnly(judged)) return
  if (evaluatedScriptOnly(judged)) return
  sent += 1
  try {
    send(
      JSON.stringify({
        site: site,
        kind: kind,
        message: settled(message || 'Unknown error').slice(0, 1500),
        stack: settled(stack || '').slice(0, 4000),
        url: location.href,
        userAgent: navigator.userAgent,
      })
    )
  } catch (ignored) {}
}
function flatten(args, from) {
  var parts = []
  for (var i = from; i < args.length; i += 1) {
    parts.push(describe(args[i]))
  }
  return parts.join(' ')
}
import { recovering, speculative } from '../../utils/errors/FailedElementUtility.js'
// Capture phase, because element load failures fire error events that do not bubble.
window.addEventListener(
  'error',
  function (event) {
    try {
      if (event.target && event.target !== window && event.target.tagName) {
        // data-probe marks a lookup, not a dependency: a missing client
        // favicon draws a letter tile. Held, not filed.
        var address = event.target.src || event.target.href || ''
        if (event.target.hasAttribute('data-probe')) {
          hold('probe', 'No answer at ' + address, '')
        } else if (speculative(event.target)) {
          hold('hint', 'Declined ' + address.split('?')[0], '')
        } else if (marketingBeacon(address)) {
          hold('beacon', 'No answer from ' + address.split('?')[0], '')
        } else if (siteTag(address)) {
          hold('tag', 'No answer from ' + address.split('?')[0], '')
        } else if (recovering(event.target)) {
          hold('recovering', 'Asking again for ' + address, '')
        } else {
          report(
            'resource',
            'Failed to load ' + event.target.tagName.toLowerCase() + ': ' + address
          )
        }
      } else if (muted(event)) {
        var hosts = opaqueHosts()
        hold(
          'opaque',
          'A script from another origin threw and the browser withheld it. ' +
            (hosts.length
              ? 'Cross-origin scripts on the page carrying no CORS: ' + hosts.join(', ')
              : 'No script on the page accounts for it.')
        )
      } else {
        report(
          'uncaught',
          event.message || describe(event.error),
          causeChain(event.error, event.error && event.error.stack)
        )
      }
    } finally {
      if (!loud) event.preventDefault()
    }
  },
  true
)
window.addEventListener('unhandledrejection', function (event) {
  try {
    var reason = event.reason
    report('rejection', describe(reason), causeChain(reason, reason && reason.stack))
  } finally {
    if (!loud) event.preventDefault()
  }
})
// Library warnings go to the collector, not the visitor's console. Each captures its stack
// inline, since a helper's frame would be the one removed.
;['error', 'warn', 'trace'].forEach(function (level) {
  var original = console[level]
  console[level] = function () {
    var where
    try {
      throw new Error('reporter')
    } catch (error) {
      where = error.stack
    }
    report(
      'console',
      flatten(arguments, 0),
      causeChain(arguments[0], loggedStack(arguments, where))
    )
    if (loud) original.apply(console, arguments)
  }
})
var originalAssert = console.assert
console.assert = function (condition) {
  if (condition) return
  var where
  try {
    throw new Error('reporter')
  } catch (error) {
    where = error.stack
  }
  report('console', 'Assertion failed: ' + flatten(arguments, 1), callerFrames(where))
  if (loud) originalAssert.apply(console, arguments)
}
if (window.fetch) {
  var originalFetch = window.fetch
  // Must be a named function: Safari and Firefox name this frame from `fetch.name`, and
  // `withoutOwnFetch` looks for that name.
  window.fetch = function fetch(input) {
    var target = typeof input === 'string' ? input : (input && input.url) || ''
    // Read here rather than in the handler, because `init` is the
    // caller's object and it is theirs to reuse once the call is made.
    var init = arguments[1]
    var verb =
      (init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET'
    // Reports about the reporter's own request would loop, so the endpoint passes through unwrapped.
    if (target.indexOf(endpoint) === 0) return originalFetch.apply(window, arguments)
    // Read now: by the time a failure arrives, a reader who left has already come back.
    var leftBefore = departures
    var askedAway = offscreen()
    return originalFetch.apply(window, arguments).then(
      function (response) {
        if (response.status >= 500) {
          var where = target.split('?')[0]
          // A failing beacon is someone else's endpoint, so it is held, not filed.
          if (marketingBeacon(target)) {
            hold('beacon', 'HTTP ' + response.status + ' from ' + where, '')
            return response
          }
          // The build check's caller ignores any error status too, so it is held.
          if (buildProbe(target)) {
            hold('probe', 'HTTP ' + response.status + ' from the build check', '')
            return response
          }
          // One 504 is the proxy timing out on a slow upstream, and the
          // feeds retry. A second from the same endpoint means it is down.
          if (response.status === 504 && !slow[where]) {
            slow[where] = true
            hold('slow', 'No answer in time from ' + where, '')
          } else {
            report('http', 'HTTP ' + response.status + ' from ' + where)
          }
        }
        return response
      },
      function (error) {
        // Components abort requests on unmount, so AbortError is normal.
        if (error && error.name === 'AbortError') {
          hold('aborted', 'Cancelled ' + target.split('?')[0], '')
          throw error
        }
        // iOS turns a request killed by leaving the page into `TypeError:
        // Load failed`. If the page was away during the request, it is held.
        if (unloading || askedAway || offscreen() || departures !== leftBefore) {
          hold('aborted', 'Cancelled by leaving ' + target.split('?')[0], '')
          throw error
        }
        if (marketingBeacon(target)) {
          hold('beacon', 'No answer from ' + target.split('?')[0], '')
          throw error
        }
        if (buildProbe(target)) {
          hold('probe', 'No answer to the build check from ' + target.split('?')[0], '')
          throw error
        }
        if (chatProbe(target, verb)) {
          hold('probe', 'No answer to the chat check from ' + target.split('?')[0], '')
          throw error
        }
        // Sent with its stack, so the extension and injected-script filters can judge it.
        report(
          'network',
          (error && error.message ? error.message : String(error)) +
            ' fetching ' +
            target.split('?')[0],
          error && error.stack
        )
        throw error
      }
    )
  }
}
