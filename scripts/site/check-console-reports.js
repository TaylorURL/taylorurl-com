#!/usr/bin/env node
/**
 * Checks that the page's reporter rules extension and in-app script output as the browser's,
 * not the site's, and that the site's own output still reports. Run: npm run check:console-reports
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { cases, expect as check, fail, finish } from '../harness/checks.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PAGE = readFileSync(path.join(ROOT, 'index.html'), 'utf8')

const scripts = [...PAGE.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1])
const reporter = scripts.find(source => source.includes('/report'))
if (!reporter) {
  fail('the page no longer carries an inline script that names the collector')
  process.exit(1)
}

function hideDocument(sandbox, watching) {
  sandbox.document.visibilityState = 'hidden'
  for (const handler of watching.visibilitychange || []) handler({})
}

function showDocument(sandbox, watching) {
  sandbox.document.visibilityState = 'visible'
  for (const handler of watching.visibilitychange || []) handler({})
}

function leavePage(sandbox, watching, listeners) {
  hideDocument(sandbox, watching)
  for (const handler of listeners.pagehide || []) handler({})
}

/** An `addEventListener` that keeps each handler under its event, for these moves to call. */
const registering = handlers => (type, handler) => {
  ;(handlers[type] = handlers[type] || []).push(handler)
}

/**
 * Runs the reporter alone and returns what it posts. `fetch` never answers on its own, so reports
 * fall through to `sendBeacon`, which a test can read.
 */
function collector(scriptTags, siteTags, trackerLost) {
  const posted = []
  const listeners = {}
  const watching = {}
  // Held open: the fault depends on what the document does while a request is in flight.
  const inFlight = []
  const sandbox = {
    Promise,
    TypeError,
    fetch(address) {
      let settle
      let fail
      const answer = new Promise((resolve, reject) => {
        settle = resolve
        fail = reject
      })
      inFlight.push({ address, settle, fail })
      return answer
    },
    JSON,
    URL,
    Error,
    Blob: class {},
    location: {
      href: 'https://www.taylorurl.com/start',
      search: '',
      origin: 'https://www.taylorurl.com',
      hostname: 'www.taylorurl.com',
    },
    navigator: {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_6_1 like Mac OS X) Safari/604.1',
      sendBeacon(endpoint, body) {
        posted.push(JSON.parse(body))
        return true
      },
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener: registering(listeners),
    document: {
      visibilityState: 'visible',
      addEventListener: registering(watching),
      getElementsByTagName: () => scriptTags || [],
    },
    console: { error() {}, warn() {}, trace() {}, assert() {}, log() {} },
    setTimeout() {},
    clearTimeout() {},
  }
  sandbox.window = sandbox
  sandbox.self = sandbox
  // Left off, these model a page whose tag block or tracker recovery never ran, which must stay loud.
  if (siteTags) sandbox.__siteTags = siteTags
  if (trackerLost) sandbox.__trackerLost = () => {}
  const context = vm.createContext(sandbox)
  new vm.Script(reporter, { filename: 'https://www.taylorurl.com/start' }).runInContext(context)
  return {
    posted,
    // The filename becomes the origin in the frames the reporter reads.
    from(origin, body) {
      new vm.Script(body, { filename: origin }).runInContext(context)
    },
    throws(event) {
      for (const handler of listeners.error || []) handler({ preventDefault() {}, ...event })
    },
    rejects(reason) {
      for (const handler of listeners.unhandledrejection || [])
        handler({ preventDefault() {}, reason })
    },
    held() {
      return sandbox.window.__reporter.replay()
    },
    hidden: () => hideDocument(sandbox, watching),
    shown: () => showDocument(sandbox, watching),
    frozen: () => leavePage(sandbox, watching, listeners),
    thawed() {
      sandbox.document.visibilityState = 'visible'
      for (const handler of listeners.pageshow || []) handler({})
      for (const handler of watching.visibilitychange || []) handler({})
    },
    /**
     * Fetches through the page's wrapped `fetch`. The test fails the request after hiding and
     * showing the document, the order it happens on a phone.
     */
    asks(address) {
      const answer = sandbox.window.fetch(address)
      // The wrapper rethrows; caught so this process has no unhandled rejection.
      answer.catch(() => {})
      const request = inFlight[inFlight.length - 1]
      const drain = () => new Promise(resolve => setImmediate(resolve))
      return {
        loses() {
          request.fail(new TypeError('Load failed'))
          return drain()
        },
        answers(status) {
          request.settle({ status })
          return drain()
        },
      }
    },
  }
}

// Without this the VM appends `file://` frames no page sees, which would pass the extension test
// for the wrong reason.
Error.stackTraceLimit = 2

const extension = collector()
extension.from(
  'safari-web-extension://A1B2C3/asl.js',
  "function scanListeners() { console.error('[ASL] anti-cheat listener detected') }\nscanListeners()"
)
check(
  extension.posted.length === 0,
  'a line an extension wrote to the console was filed as a fault against this site, ' +
    'so the console path is reaching the collector without a stack again'
)

const site = collector()
site.from(
  'https://www.taylorurl.com/assets/index-abcd1234.js',
  "function loadPanel() { console.error('a real failure in the site') }\nloadPanel()"
)
check(
  site.posted.length === 1,
  'the site wrote to the console and nothing was filed, so the reporter has gone quiet ' +
    'on its own code'
)
check(
  /assets\/index-abcd1234\.js/.test((site.posted[0] || {}).stack || ''),
  'a console report reached the collector without the frame it came from, so whoever reads ' +
    'it cannot tell which file wrote it'
)

// WebKit names in-app browser frames `user-script:`, which has no `://`, so a stack of only those
// must still count as injected.
const inApp = collector()
inApp.from(
  'user-script:804',
  "function bridge() { console.error('[Bridge] This version has Break Change') }\nbridge()"
)
check(
  inApp.posted.length === 0,
  'a line an in-app browser injected into the page was filed as a fault against this site, ' +
    'so a stack with no scheme in it is being read as the site again'
)

const alongside = collector()
alongside.from(
  'https://www.taylorurl.com/assets/index-abcd1234.js',
  "function loadPanel() { console.error('a real failure alongside an in-app browser') }\nloadPanel()"
)
check(
  alongside.posted.length === 1,
  'the site wrote to the console and nothing was filed, so the injected-script test is ' +
    'swallowing the site with it'
)

const asserted = collector()
asserted.from(
  'safari-web-extension://A1B2C3/asl.js',
  "function guard() { console.assert(false, 'extension assertion') }\nguard()"
)
check(
  asserted.posted.length === 0,
  'a failed assertion inside an extension was filed against this site, so `console.assert` ' +
    'still reports without a stack'
)

// A muted cross-origin throw ("Script error.") carries nothing to act on, so it is held, not filed.
const TAG_SCRIPTS = [
  { src: 'https://www.googletagmanager.com/gtag/js?id=G-TEST', crossOrigin: 'anonymous' },
  { src: 'https://connect.facebook.net/en_US/fbevents.js', crossOrigin: null },
  { src: 'https://www.taylorurl.com/assets/index-abcd1234.js', crossOrigin: 'anonymous' },
]
const MUTED = { message: 'Script error.', filename: '', lineno: 0, colno: 0, error: null }

const opaque = collector(TAG_SCRIPTS)
opaque.throws(MUTED)
check(
  opaque.posted.length === 0,
  'a throw the browser refused to describe was filed as a fault, so the queue is carrying a ' +
    'ticket whose message is two words and cannot ever carry more'
)
const heldOpaque = opaque.held().filter(entry => entry.kind === 'opaque')
check(
  heldOpaque.length === 1,
  'a muted throw was dropped rather than held, so a live console can no longer see that ' +
    'anything threw at all'
)
check(
  /connect\.facebook\.net/.test((heldOpaque[0] || {}).message || ''),
  'a muted throw was held without naming what the page fetched without CORS, which is the ' +
    'only lead there is on one'
)
check(
  !/googletagmanager|taylorurl\.com/.test((heldOpaque[0] || {}).message || ''),
  'a script fetched with `crossorigin` was named as a suspect in a muted throw, so the ' +
    'reporter is no longer reading the attribute that rules it out'
)

const real = collector(TAG_SCRIPTS)
real.throws({
  message: 'Uncaught TypeError: e.plan is undefined',
  filename: 'https://www.taylorurl.com/assets/index-abcd1234.js',
  lineno: 412,
  colno: 9,
  error: { stack: 'TypeError: e.plan is undefined\n  at https://www.taylorurl.com/assets/x.js:1' },
})
check(
  real.posted.length === 1,
  'an uncaught error naming its own file was not filed, so `muted` has widened onto the ' +
    'site’s own faults and the reporter has gone quiet on them'
)

const injected = collector([])
injected.throws(MUTED)
check(
  injected.posted.length === 0 && injected.held().some(entry => entry.kind === 'opaque'),
  'a muted throw with nothing on the page to explain it was filed against the site, so an ' +
    'injected script is being reported as this site breaking'
)

// WebKit's `stack` holds only frames, without `name: message`, so the message must be added or
// Safari reports lose it.
const WEBKIT_FRAME = '@https://www.taylorurl.com/start:101:32'
const webkit = collector()
webkit.rejects({
  name: 'Error',
  message: 'The page could not start: TypeError: Failed to fetch dynamically imported module',
  stack: WEBKIT_FRAME,
})
check(
  webkit.posted.length === 1,
  'an unhandled rejection was not filed at all, so the reporter has gone quiet on the one path ' +
    'a boot that never started reports through'
)
check(
  /could not start/.test((webkit.posted[0] || {}).message || ''),
  'a rejection off WebKit was filed with its frames and without its message, so the ticket ' +
    'names a line and cannot say what went wrong at it'
)
check(
  ((webkit.posted[0] || {}).stack || '').includes(WEBKIT_FRAME),
  'a rejection was filed without the frame it came from, so nobody reading it can open the line'
)

// V8 already starts the stack with the message, so it must not be added twice.
const chrome = collector()
chrome.rejects(new Error('The page could not start: TypeError: Failed to fetch'))
check(
  (String((chrome.posted[0] || {}).message || '').match(/could not start/g) || []).length === 1,
  'a rejection off V8 is filed with its message twice, because a head was put back on a stack ' +
    'that already carried one'
)

const bare = collector()
bare.rejects({ stack: 'TypeError: e.plan is undefined\n  at https://www.taylorurl.com/a.js:1' })
check(
  /e\.plan is undefined/.test((bare.posted[0] || {}).message || ''),
  'a rejection carrying only a stack stopped reporting what that stack said'
)

// On iOS a rejected extension API call has no stack, so only its message shows it is the extension's.
function stackless(message) {
  const error = new Error(message)
  delete error.stack
  return error
}

const bridged = collector()
bridged.rejects(stackless('Invalid call to runtime.sendMessage(). Tab not found.'))
check(
  bridged.posted.length === 0,
  'a stackless rejection naming an extension API was filed against the site, so an extension ' +
    'talking to a background page that has gone is reported as this site breaking'
)
check(
  bridged.held().some(entry => /runtime\.sendMessage/.test(entry.message)),
  'a stackless extension rejection was dropped instead of held, so a live console cannot say ' +
    'that anything threw at all'
)

const quoting = collector()
quoting.rejects({
  name: 'Error',
  message: 'Our own wrapper around runtime.sendMessage failed',
  stack: '@https://www.taylorurl.com/start:101:32',
})
check(
  quoting.posted.length === 1,
  'a rejection carrying a site frame stopped reporting because its message quoted an extension ' +
    'API, so the name test has widened onto the site’s own faults'
)

const stackfree = collector()
stackfree.rejects(stackless('The page could not start: TypeError: Failed to fetch'))
check(
  stackfree.posted.length === 1,
  'a stackless rejection off the site’s own boot was held rather than filed, so the one path a ' +
    'page that never started reports through has gone quiet'
)

// Google loads extra containers off the same host with `cx`/`gtm` parameters the page never writes;
// those failures are not the site's.
const SITE_TAGS = [
  'https://www.googletagmanager.com/gtag/js?id=G-TEST',
  'https://connect.facebook.net/en_US/fbevents.js',
]
function scriptFailure(address) {
  return {
    target: {
      tagName: 'SCRIPT',
      src: address,
      hasAttribute: () => false,
      getAttribute: () => null,
    },
  }
}

const chained = collector(TAG_SCRIPTS, SITE_TAGS)
chained.throws(
  scriptFailure('https://www.googletagmanager.com/gtag/js?id=AW-1841574&cx=c&gtm=4e69')
)
check(
  chained.posted.length === 0,
  'a container Google loaded off its own host was filed as a site fault, so a blocked ad tag ' +
    'is opening tickets against a site nobody can fix them on'
)
check(
  chained.held().some(entry => entry.kind === 'beacon'),
  'a chained tag was dropped rather than held, so the live console can no longer see that the ' +
    'vendor traffic is failing at all'
)

// The site's own tag is held here; the tag block decides once it knows how the other vendor's tag ended.
const ours = collector(TAG_SCRIPTS, SITE_TAGS)
ours.throws(scriptFailure('https://www.googletagmanager.com/gtag/js?id=G-TEST'))
check(
  ours.posted.length === 0,
  'the site’s own tag was filed the moment it failed, so the reader who blocks the host is ' +
    'opening a ticket again before anything has looked at what the other vendor did'
)
check(
  ours.held().some(entry => entry.kind === 'tag'),
  'the site’s own tag failed and was dropped rather than held, so a live console can no longer ' +
    'see that the page’s own wiring is failing at all'
)

const unknown = collector(TAG_SCRIPTS)
unknown.throws(
  scriptFailure('https://www.googletagmanager.com/gtag/js?id=AW-1841574&cx=c&gtm=4e69')
)
check(
  unknown.posted.length === 1,
  'a page that recorded no tags of its own went quiet on a loader host anyway, so the filter ' +
    'is guessing where it has nothing to compare against'
)

const loader = scripts.find(source => source.includes('__siteTags = []'))
if (!loader) {
  fail('the page no longer carries the block that writes its tags')
  process.exit(1)
}

/** Runs the tag block with a fake `document.head` and returns a way to answer each tag it appends. */
function tagLoader(search = '') {
  const filed = []
  const kept = []
  const appended = []
  const listeners = {}
  const watching = {}
  const sandbox = {
    Date,
    URL,
    setTimeout() {},
    addEventListener: registering(listeners),
    removeEventListener() {},
    location: { search },
    document: {
      visibilityState: 'visible',
      addEventListener: registering(watching),
      createElement() {
        const node = { async: false, src: '', crossOrigin: null, on: {} }
        node.addEventListener = (type, handler) => {
          node.on[type] = handler
        }
        return node
      },
      head: { appendChild: node => appended.push(node) },
    },
  }
  sandbox.window = sandbox
  // The reporter is already up by the time a tag settles.
  sandbox.__reporter = {
    file(kind, message) {
      filed.push({ kind, message })
    },
    hold(kind, message) {
      kept.push({ kind, message })
    },
  }
  const context = vm.createContext(sandbox)
  new vm.Script(loader, { filename: 'https://www.taylorurl.com/start' }).runInContext(context)
  // Without click parameters, tags load on the first touch.
  if (!search) for (const handler of listeners.pointerdown || []) handler({})
  const settled = new Set()
  return {
    filed,
    kept,
    hides: () => hideDocument(sandbox, watching),
    leaves: () => leavePage(sandbox, watching, listeners),
    shows: () => showDocument(sandbox, watching),
    written: sandbox.__siteTags,
    fetched: appended.map(node => node.src),
    // A tag refused for its CORS mode is asked for twice, so this answers the oldest unanswered ask.
    answer(host, arrived) {
      const node = appended.find(each => each.src.includes(host) && !settled.has(each))
      if (!node) throw new Error(`the page wrote no unanswered tag to ${host}`)
      settled.add(node)
      node.on[arrived ? 'load' : 'error']({})
      return node
    },
    // Returns false instead of throwing, so a missing second ask fails the check that describes it.
    again(host, arrived) {
      const node = appended.find(each => each.src.includes(host) && !settled.has(each))
      if (!node) return false
      settled.add(node)
      node.on[arrived ? 'load' : 'error']({})
      return true
    },
    asks(host) {
      return appended.filter(each => each.src.includes(host))
    },
  }
}

const wrote = tagLoader()
check(
  wrote.fetched.length === 2 && wrote.written.length === 2,
  'the page no longer fetches two tags from two vendors, so one failure has nothing to be read ' +
    'against and every reader running a blocker files a ticket again'
)

const blocked = tagLoader()
blocked.answer('googletagmanager.com', false)
blocked.again('googletagmanager.com', false)
blocked.answer('connect.facebook.net', false)
check(
  blocked.filed.length === 0,
  'both vendors failed together and a ticket was filed anyway, so every reader running a content ' +
    'blocker is opening one against a site nobody can fix it on'
)

const missing = tagLoader()
missing.answer('connect.facebook.net', true)
missing.answer('googletagmanager.com', false)
missing.again('googletagmanager.com', false)
check(
  missing.filed.length === 1 &&
    missing.filed[0].kind === 'resource' &&
    missing.filed[0].message.includes('googletagmanager.com'),
  'the analytics tag stopped arriving on a connection that was otherwise fine and nothing was ' +
    'filed, so the site has gone silent on its own wiring instead of quieter'
)
// Must match the reporter's wording: the collector groups by message.
check(
  missing.filed[0] &&
    missing.filed[0].message ===
      'Failed to load script: https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%',
  'the loader files a failed tag in words the reporter does not use, so the same fault arrives at ' +
    'the collector under a second name and neither one ever counts a recurrence'
)

const noPixel = tagLoader()
noPixel.answer('googletagmanager.com', true)
noPixel.answer('connect.facebook.net', false)
check(
  noPixel.filed.length === 1 && noPixel.filed[0].message.includes('connect.facebook.net'),
  'the pixel stopped arriving while Google’s tag loaded and nothing was filed, so an audience ' +
    'nobody is reaching reads exactly like an audience nobody clicked'
)

const waiting = tagLoader()
waiting.answer('googletagmanager.com', false)
waiting.again('googletagmanager.com', false)
check(
  waiting.filed.length === 0,
  'a failed tag was filed before the other had answered, so the rule is decided on the half of ' +
    'the evidence that cannot decide it'
)

// Only Google's tag uses CORS mode, so a proxy or blocker stub fails it and not Meta's; the plain
// second ask tells that apart from a missing library.
const substituted = tagLoader()
substituted.answer('googletagmanager.com', false)
substituted.again('googletagmanager.com', true)
substituted.answer('connect.facebook.net', true)
check(
  substituted.filed.length === 0,
  'the analytics tag was refused for its CORS mode, arrived on the plain ask and was filed anyway, ' +
    'so a reader whose proxy or blocker answers for one vendor opens a ticket every time they visit'
)

const asks = substituted.asks('googletagmanager.com')
check(
  asks.length === 2 && asks[0].crossOrigin === 'anonymous' && asks[1].crossOrigin === null,
  'the tag is asked for a second time in the same CORS mode that was just refused, so the ask ' +
    'cannot tell a refused mode from a missing library and recovers nobody'
)

const pixelOnce = tagLoader()
pixelOnce.answer('connect.facebook.net', false)
check(
  pixelOnce.asks('connect.facebook.net').length === 1,
  'the pixel is fetched a second time after it fails, so a tag that was never asked for in CORS ' +
    'mode pays for a retry that can only repeat its own failure'
)

const reallyGone = tagLoader()
reallyGone.answer('connect.facebook.net', true)
reallyGone.answer('googletagmanager.com', false)
reallyGone.again('googletagmanager.com', false)
check(
  reallyGone.filed.length === 1 &&
    reallyGone.filed[0].message ===
      'Failed to load script: https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%',
  'the analytics tag failed on both asks while the pixel arrived and nothing was filed, so the ' +
    'second ask has silenced the one report on this host that was ever worth having'
)

// A script still loading when the page is hidden or left fires `error` like a missing library, so
// those failures are held, not filed.

const walked = tagLoader('?gclid=EAIaIQobChM&gad_source=5')
check(
  walked.fetched.length === 2,
  'an arrival carrying click parameters no longer fetches its tags at once, so the reader who ' +
    'paid for is measured against whatever page they moved to'
)
walked.answer('connect.facebook.net', true)
walked.leaves()
walked.answer('googletagmanager.com', false)
walked.again('googletagmanager.com', false)
check(
  walked.filed.length === 0,
  'a tag cancelled by the reader navigating away was filed as a missing library, so every visitor ' +
    'who taps through before the page settles opens a ticket against a site that was working'
)
check(
  walked.kept.length === 1 && walked.kept[0].kind === 'tag',
  'a tag failure the loader declined to file was dropped rather than held, so it cannot be read ' +
    'off the live console at all'
)

// Backgrounding hides the page and suspends it without firing `pagehide`.
const hidden = tagLoader('?gad_campaignid=24247626934')
hidden.answer('connect.facebook.net', true)
hidden.hides()
hidden.answer('googletagmanager.com', false)
hidden.again('googletagmanager.com', false)
check(
  hidden.filed.length === 0,
  'a tag killed by the phone suspending a backgrounded tab was filed as a missing library, so the ' +
    'reporter reads a locked screen as a fault on the site'
)

const stayed = tagLoader()
stayed.answer('connect.facebook.net', true)
stayed.answer('googletagmanager.com', false)
stayed.again('googletagmanager.com', false)
check(
  stayed.filed.length === 1 &&
    stayed.filed[0].kind === 'resource' &&
    stayed.filed[0].message ===
      'Failed to load script: https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%',
  'the analytics tag failed on both asks in front of a reader who never left the page and nothing ' +
    'was filed, so the departure check has silenced the one report on this host worth having'
)

// A request torn down while away fails after the page is visible again, so the verdict reads where
// the page was during the request.
const returned = tagLoader()
returned.answer('connect.facebook.net', true)
returned.leaves()
returned.shows()
returned.answer('googletagmanager.com', false)
returned.again('googletagmanager.com', false)
check(
  returned.filed.length === 0,
  'a tag torn down while the reader was away was filed because they were back by the time it ' +
    'failed, so the verdict is read off where the page ended rather than where the request lived'
)

// WebKit reports a request killed by hiding the page as `TypeError: Load failed`, the same as a dead
// endpoint, so the reporter checks whether the page was away during the request.
const DESK = '/api/calls-admin'

const watched = collector()
await watched.asks(DESK).loses()
check(
  watched.posted.length === 1,
  'a request that failed while the reader was looking at the page was not filed, so the ' +
    'reporter has gone quiet on the failures somebody is actually sitting in front of'
)
check(
  /Load failed fetching \/api\/calls-admin/.test((watched.posted[0] || {}).message || ''),
  'a failed request was filed without saying what failed or where, which is the whole content ' +
    'of a network report'
)

// `pageshow` clears the leaving flag before the failure arrives, so the flag alone is not enough.
const cached = collector()
const acrossFreeze = cached.asks(DESK)
cached.frozen()
cached.thawed()
await acrossFreeze.loses()
check(
  cached.posted.length === 0,
  'a request the browser tore down while the page was frozen was filed as an endpoint failing, ' +
    'because the leaving flag was read after `pageshow` had already put it back down'
)
check(
  cached.held().some(entry => entry.kind === 'aborted'),
  'a request cancelled by leaving was dropped rather than held, so a live console can no longer ' +
    'see that it went at all'
)

// Locking a phone or switching apps hides the page without firing `pagehide`.
const backgrounded = collector()
const acrossHide = backgrounded.asks(DESK)
backgrounded.hidden()
backgrounded.shown()
await acrossHide.loses()
check(
  backgrounded.posted.length === 0,
  'a request killed by the phone suspending a hidden tab was filed as a fault, so every reader ' +
    'who locks their screen mid-call opens a ticket against an endpoint that is answering'
)

const away = collector()
away.hidden()
const whileAway = away.asks(DESK)
await whileAway.loses()
check(
  away.posted.length === 0,
  'a request issued while the document was off screen was filed as a fault, so a console left ' +
    'holding a number reports one every time the phone sleeps'
)

// An HTTP error is a real answer, so it still files whatever the page did meanwhile.
const answered = collector()
const acrossTrip = answered.asks(DESK)
answered.frozen()
answered.thawed()
await acrossTrip.answers(500)
check(
  answered.posted.length === 1,
  'a server error was swallowed because the reader had switched tabs while it was being made, ' +
    'so the guard has widened off transport failures and onto the site’s own faults'
)

// React logs caught errors with `console.error(error)`; the report must use that error's own stack,
// not the frames of the logging call.
const announced = collector()
announced.from(
  'https://www.taylorurl.com/assets/index-abcd1234.js',
  'function announce() {\n' +
    '  var fault = new Error("Unexpected token \'=\'")\n' +
    "  fault.name = 'SyntaxError'\n" +
    '  fault.stack = "SyntaxError: Unexpected token \'=\'\\n    at https://www.taylorurl.com/assets/Particles-7f3a9c21.js:1:4096"\n' +
    '  console.error(fault)\n' +
    '}\n' +
    'announce()'
)
check(
  announced.posted.length === 1,
  'a boundary announced a failure and nothing was filed, so the reporter has gone quiet on the ' +
    'one path every caught error on the site comes through'
)
check(
  /Particles-7f3a9c21\.js/.test((announced.posted[0] || {}).stack || ''),
  'an error logged with its own stack was filed under the frames of the line that logged it, so ' +
    'a chunk that will not parse is reported as the announcement that reported it and whoever ' +
    'reads the ticket is given no file at all'
)

// React reports a recovered render as an error whose `cause` holds the real fault; the report must
// include that chain.
const recovered = collector()
const fault = new Error("Unexpected token '='")
fault.name = 'SyntaxError'
fault.stack =
  "SyntaxError: Unexpected token '='\n    at https://www.taylorurl.com/assets/Particles-7f3a9c21.js:1:4096"
const recovery = new Error(
  'There was an error during concurrent rendering but React was able to recover by instead ' +
    'synchronously rendering the entire root.',
  { cause: fault }
)
recovery.stack =
  'Error: There was an error during concurrent rendering\n' +
  '    at https://www.taylorurl.com/assets/index-abcd1234.js:9:124242\n' +
  '    at MessagePort.Oe (https://www.taylorurl.com/assets/index-abcd1234.js:2:2543)'
recovered.throws({ message: recovery.message, error: recovery })
check(
  recovered.posted.length === 1,
  'React reported a render it recovered from and nothing was filed, so an error the reader did ' +
    'meet can reach the page as a recovery notice and go unreported'
)
check(
  /Particles-7f3a9c21\.js/.test((recovered.posted[0] || {}).stack || ''),
  'an error raised about another error was filed without the chain under it, so the report is a ' +
    'scheduler frame and a paragraph about rendering with no page, component or file in it'
)

// The traffic tracker is cross-origin, in CORS mode, on filter lists and `defer`, so its first
// failure is retried rather than filed.
const TRACKER = PAGE.match(/<script[^>]*analytics-tracker[^>]*>/)
if (!TRACKER) {
  fail('the page no longer carries the traffic tracker tag')
  process.exit(1)
}
const TRACKER_SRC = (TRACKER[0].match(/src="([^"]*)"/) || [])[1]

check(
  /\sdata-tracker[\s>]/.test(TRACKER[0]),
  'the tracker tag no longer carries `data-tracker`, so the reporter files its first failure ' +
    'from the resource branch and the recovery below never gets to decide anything'
)
check(
  /onerror="__trackerLost\(this\)"/.test(TRACKER[0]),
  'the tracker tag no longer hands its failure to `__trackerLost`, so nothing asks a second time ' +
    'and every reader behind a proxy or a filter list stays unmeasured'
)

// `vercel.json` rewrites this path to the tracker; same origin, so its status can be read.
const FIRST_PARTY = '/site/measure.js'
const SERVED = {
  ok: true,
  status: 200,
  headers: { get: () => 'application/javascript; charset=utf-8' },
}
const trackerRecovery = scripts.find(source => source.includes('window.__trackerLost = function'))
if (!trackerRecovery) {
  fail('the page no longer carries the block that asks for the tracker a second time')
  process.exit(1)
}

/** Runs the tracker recovery block and returns ways to end each of its asks. */
function trackerLoader({ plain = true } = {}) {
  const filed = []
  const kept = []
  const probes = []
  const appended = []
  const listeners = {}
  const watching = {}
  const sandbox = {
    addEventListener: registering(listeners),
    document: {
      visibilityState: 'visible',
      addEventListener: registering(watching),
      createElement: () => scriptElement({}),
      head: { appendChild: node => appended.push(node) },
    },
  }
  sandbox.window = sandbox
  sandbox.__reporter = {
    file(kind, message) {
      filed.push({ kind, message })
    },
    hold(kind, message) {
      kept.push({ kind, message })
    },
  }
  // Each check answers the plain request itself. `plain: false` models a browser with no `fetch`.
  if (plain) {
    sandbox.__reporter.plain = (address, options) => {
      let answer
      let refuse
      const answered = new Promise((resolve, reject) => {
        answer = resolve
        refuse = reject
      })
      probes.push({
        address,
        options,
        answers: (response = SERVED) => {
          answer(response)
          return answered.then(
            () => {},
            () => {}
          )
        },
        refuses: () => {
          refuse(new TypeError('Failed to fetch'))
          return answered.then(
            () => {},
            () => {}
          )
        },
      })
      return answered
    }
  }
  const context = vm.createContext(sandbox)
  new vm.Script(trackerRecovery, {
    filename: 'https://www.taylorurl.com/industries/marine-services',
  }).runInContext(context)
  const tag = scriptElement({
    'data-site': 'taylorurl',
    'data-ignore': '/console,/login',
    'data-tracker': '',
  })
  tag.src = TRACKER_SRC
  return {
    filed,
    kept,
    tag,
    refused: () => sandbox.window.__trackerLost(tag),
    again: () => appended[0] && appended[0].on.error({}),
    firstParty: () => appended[1] && appended[1].on.error({}),
    arrives: () => appended[1] && appended[1].on.load && appended[1].on.load({}),
    asks: () => appended,
    probes: () => probes,
    hides: () => hideDocument(sandbox, watching),
    shows: () => showDocument(sandbox, watching),
    leaves: () => leavePage(sandbox, watching, listeners),
  }
}

/** A script element as the DOM hands one over, which is attributes and not fields. */
function scriptElement(attributes) {
  const held = { ...attributes }
  const node = {
    tagName: 'SCRIPT',
    async: false,
    src: '',
    crossOrigin: null,
    on: {},
    get attributes() {
      return Object.keys(held).map(name => ({ name, value: held[name] }))
    },
    setAttribute(name, value) {
      held[name] = String(value)
    },
    getAttribute(name) {
      return name in held ? held[name] : null
    },
    hasAttribute(name) {
      return name in held
    },
    addEventListener(type, handler) {
      node.on[type] = handler
    },
  }
  return node
}

const refused = trackerLoader()
refused.refused()
check(
  refused.asks().length === 1 && refused.filed.length === 0 && refused.kept.length === 0,
  'the tracker was not asked for a second time after its first ask was refused, so a reader whose ' +
    'proxy or antivirus answers for the host stays unmeasured and files a ticket every visit'
)

const second = refused.asks()[0]
check(
  second.crossOrigin === null && second.src === TRACKER_SRC,
  'the tracker is asked for a second time in the CORS mode that was just refused, so the ask ' +
    'cannot tell a refused mode from a file that has gone and recovers nobody'
)

check(
  second.getAttribute('data-site') === 'taylorurl' &&
    second.getAttribute('data-ignore') === '/console,/login',
  'the second ask drops the attributes the tracker configures itself from, so it loads and then ' +
    'records nothing, and a recovery that measures nobody reads exactly like one that worked'
)

check(
  second.hasAttribute('data-tracker'),
  'the second ask is not marked for the reporter to hold, so its failure is filed from the ' +
    'resource branch and the departure check never gets to see it'
)

const gone = trackerLoader()
gone.refused()
gone.again()
check(
  gone.asks().length === 2 && gone.filed.length === 0 && gone.kept.length === 0,
  'the tracker was given a verdict after two asks at the host that had just refused it twice, so ' +
    'a reader whose browser will not take this file from that host is never offered it from the ' +
    'site they are reading and is never measured'
)

const ownOrigin = gone.asks()[1] || { getAttribute: () => null, hasAttribute: () => false }
check(
  ownOrigin.src === FIRST_PARTY,
  'the third ask is not made at this site\u2019s own origin, so it meets the same host rule the ' +
    'first two met and the recovery cannot work for the reader it is for'
)
check(
  ownOrigin.getAttribute('data-site') === 'taylorurl' &&
    ownOrigin.getAttribute('data-ignore') === '/console,/login' &&
    ownOrigin.hasAttribute('data-tracker'),
  'the first-party ask drops the attributes the tracker configures itself from, so it loads and ' +
    'then measures nothing while the page reads as recovered'
)

const measured = trackerLoader()
measured.refused()
measured.again()
measured.arrives()
check(
  measured.filed.length === 0 && measured.kept.length === 0 && measured.probes().length === 0,
  'the tracker arriving from this site\u2019s own origin still ends in a report or a held ' +
    'failure, so a recovery that worked is filed as a fault'
)

// The probe goes to the first-party address: an opaque answer carries no status, and a script-only
// block lets a plain `fetch` through.
gone.firstParty()
check(
  gone.filed.length === 0 && gone.probes().length === 1,
  'the tracker was filed as a file that had gone before anything had asked whether this site is ' +
    'serving it, so a reader whose browser refuses the script opens a ticket on every visit ' +
    'against a file being served to everybody else'
)
const lastAsk = gone.probes()[0] || {}
check(
  lastAsk.address === FIRST_PARTY && !(lastAsk.options && lastAsk.options.mode === 'no-cors'),
  'the last question is an opaque one, or asked somewhere other than this site\u2019s own copy, ' +
    'so its answer carries no status and cannot separate a browser refusing the script from a ' +
    'file that has stopped being served - which is the report #2063 shipped and this one is'
)

await lastAsk.answers()
check(
  gone.filed.length === 0,
  'this site served the tracker on the plain request and the failure was still filed as a file ' +
    'that had gone, so the reader whose browser refuses the script files a ticket on every visit'
)
check(
  gone.kept.length === 1 && gone.kept[0].kind === 'tag',
  'a tracker the recovery declined to file was dropped rather than held, so a reader losing it ' +
    'cannot be seen from the live console at all'
)

// Must match the reporter's wording: the collector groups by message.
const trackerGone = trackerLoader()
trackerGone.refused()
trackerGone.again()
trackerGone.firstParty()
await trackerGone
  .probes()[0]
  .answers({ ok: false, status: 404, headers: { get: () => 'text/plain' } })
check(
  trackerGone.filed.length === 1 &&
    trackerGone.filed[0].kind === 'resource' &&
    trackerGone.filed[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'this site answered that the tracker is not there and nothing was filed, so the second ask and ' +
    'the two after it have silenced the only report on this address worth having'
)

// The site answers unknown paths with its HTML at 200, so a status alone does not prove the script
// is there.
const notTheScript = trackerLoader()
notTheScript.refused()
notTheScript.again()
notTheScript.firstParty()
await notTheScript
  .probes()[0]
  .answers({ ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' } })
check(
  notTheScript.filed.length === 1 &&
    notTheScript.filed[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'this site answered the first-party address with something that is not the tracker and it was ' +
    'read as the file being there, so a rewrite that had gone would hold every report on it'
)

const refusedOutright = trackerLoader()
refusedOutright.refused()
refusedOutright.again()
refusedOutright.firstParty()
await refusedOutright.probes()[0].refuses()
check(
  refusedOutright.filed.length === 0,
  'a tracker this browser refused on every ask, including a plain one that never got an answer, ' +
    'was filed as a file that had stopped being served, which is the report #2054 shipped a ' +
    'second ask to stop and that no ask at that host can reach'
)
check(
  refusedOutright.kept.length === 1 && refusedOutright.kept[0].kind === 'tag',
  'a tracker the recovery declined to file for want of any answer was dropped rather than held, ' +
    'so a reader losing it cannot be seen from the live console at all'
)

const unasked = trackerLoader({ plain: false })
unasked.refused()
unasked.again()
unasked.firstParty()
check(
  unasked.filed.length === 1 &&
    unasked.filed[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'a browser that cannot make the plain request files nothing when the tracker fails on every ' +
    'ask, so the report is lost on every browser the question cannot be put in'
)

const walkedOut = trackerLoader()
walkedOut.refused()
walkedOut.leaves()
walkedOut.again()
check(
  walkedOut.filed.length === 0,
  'a tracker cancelled by the reader navigating away was filed as a file that had gone, so every ' +
    'visitor who taps through the first moment of the page opens a ticket against a working site'
)
check(
  walkedOut.kept.length === 1 && walkedOut.kept[0].kind === 'tag',
  'a tracker failure the recovery declined to file was dropped rather than held, so it cannot be ' +
    'read off the live console at all'
)
check(
  walkedOut.probes().length === 0,
  'a tracker cancelled by the reader leaving asks the host a further question on the way out, ' +
    'which is a request issued into a document being dismantled to settle a verdict already ' +
    'reached'
)

const backgroundedTag = trackerLoader()
backgroundedTag.refused()
backgroundedTag.hides()
backgroundedTag.shows()
backgroundedTag.again()
check(
  backgroundedTag.filed.length === 0,
  'a tracker killed by the phone suspending a backgrounded tab was filed, so the reporter reads a ' +
    'locked screen as a fault on the site'
)

const cameBack = trackerLoader()
cameBack.refused()
cameBack.leaves()
cameBack.shows()
cameBack.again()
check(
  cameBack.filed.length === 0,
  'a tracker torn down while the reader was away was filed because they were back by the time it ' +
    'failed, so the verdict is read off where the page ended rather than where the request lived'
)

const marked = collector(undefined, undefined, true)
const markedTag = scriptElement({ 'data-tracker': '' })
markedTag.src = TRACKER_SRC
marked.throws({ target: markedTag })
check(
  marked.posted.length === 0 && marked.held().some(entry => entry.kind === 'recovering'),
  'the reporter files a marked tracker ask from its resource branch, so the first refusal is a ' +
    'ticket again however many times the recovery goes on to ask'
)

const unrecovered = collector()
const unrecoveredTag = scriptElement({ 'data-tracker': '' })
unrecoveredTag.src = TRACKER_SRC
unrecovered.throws({ target: unrecoveredTag })
check(
  unrecovered.posted.length === 1 &&
    unrecovered.posted[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'a page carrying the mark but no recovery held the failure anyway, so a block that stopped ' +
    'running takes the only report of it with it and nothing anywhere says so'
)

// The collector groups by message, so these two wordings must match.
check(
  trackerGone.filed[0] &&
    unrecovered.posted[0] &&
    trackerGone.filed[0].message === unrecovered.posted[0].message,
  'the recovery files a lost tracker in different words from the reporter’s own resource branch, ' +
    'so one fault reaches the collector under two names and neither ever counts a recurrence'
)

const ordinary = collector(undefined, undefined, true)
ordinary.throws({ target: scriptElement({}) })
check(
  ordinary.posted.length === 1,
  'an ordinary script failure stopped being filed, so the tracker’s recovery has widened into a ' +
    'mute over every script on the page'
)

await finish({
  hint: 'a line an extension wrote is the browser talking; only the site answers here',
})

console.log(
  `check-console-reports: ${cases.length} checks hold — the console path files with the frames it ` +
    'came from, an error logged with a stack of its own files from that stack, an error raised ' +
    'about another one carries the chain under it, an extension writing to the console is ruled ' +
    'the browser rather than the site, a throw the browser refused to describe is held rather ' +
    'than filed, the traffic tracker is asked for a second time before anything is filed against ' +
    'it and held when the reader walked out, and the output the site writes itself still reports'
)
