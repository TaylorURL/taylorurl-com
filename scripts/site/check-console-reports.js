#!/usr/bin/env node
/**
 * That the extension test the reporter already carries can actually reach a
 * console report.
 *
 *   npm run check:console-reports
 *
 * An extension injects its scripts into the page, so anything thrown inside one
 * arrives carrying nothing of the site in its stack, and `extensionOnly` is
 * where that is ruled the visitor's browser rather than the site's fault. It
 * reads a stack, and it is only ever as good as the stack it is handed.
 *
 * A throw and an unhandled rejection both arrive holding one. A console call
 * does not: it arrives with its arguments and nothing whatever about where it
 * came from, so for as long as the console wrappers filed without one the test
 * was handed `undefined`, answered false, and every line an extension wrote to
 * `console.error` was filed as a fault against this site. On 2026-09-10 that
 * was six tickets off a single page load on `/start` -- a userscript in one
 * visitor's browser narrating itself, in a language the site does not publish
 * in, against a page that was working.
 *
 * That is the failure worth guarding against, because of how it reads from the
 * outside: the filter was there, it was documented, it was correct, and on one
 * of the three paths into the collector it was dead code. Nothing announces a
 * filter that never fires. So this asks the question behaviourally rather than
 * by reading the source -- it runs the page's own reporter and watches what
 * reaches the collector -- and a stack that stops carrying the caller fails it
 * whatever the wrappers look like.
 *
 * Both directions are checked, and the second matters more than the first. The
 * site's own code is served from this origin and never from an extension one,
 * so a site frame survives the strip and reports exactly as it always has. A
 * change here that started swallowing the site's own console output would be
 * the reporter going quiet, which is the one failure this whole file exists to
 * make impossible.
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

/*
 * A phone takes a page away in two shapes. A tab sent behind something hides
 * the document and may never fire `pagehide`; a page navigated away from, or
 * frozen into the back/forward cache, fires both. Each sandbox below hands its
 * page these moves, over the listeners that page has registered with it.
 */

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
 * Stands the reporter up on its own and returns what it posts. Nothing here
 * offers a `Worker`, and the `fetch` it does offer never answers on its own, so
 * reports fall through to `sendBeacon`, which is the one transport a test can
 * read.
 */
function collector(scriptTags, siteTags, trackerLost) {
  const posted = []
  const listeners = {}
  const watching = {}
  // Requests the page has asked for and the network has not yet done anything
  // about. Held open deliberately: the fault this file guards against is
  // decided by what happens to the document while a request is in flight, so a
  // test has to be able to leave one there.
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
      // What the page has fetched from elsewhere, which is what the reporter
      // reads to say where a muted throw could have come from.
      getElementsByTagName: () => scriptTags || [],
    },
    console: { error() {}, warn() {}, trace() {}, assert() {}, log() {} },
    setTimeout() {},
    clearTimeout() {},
  }
  sandbox.window = sandbox
  sandbox.self = sandbox
  // What the block above this one in the page recorded itself as having
  // written. Left off, this is a page whose tags never got that far.
  if (siteTags) sandbox.__siteTags = siteTags
  // And whether the tracker's recovery is up. Left off, this is the page as it
  // stood before #2054 - and the page whose recovery block somehow did not run,
  // which has to stay loud for the same reason an absent `__siteTags` does.
  if (trackerLost) sandbox.__trackerLost = () => {}
  const context = vm.createContext(sandbox)
  new vm.Script(reporter, { filename: 'https://www.taylorurl.com/start' }).runInContext(context)
  return {
    posted,
    // Runs a line of script as though it had been served from `origin`, which
    // is what puts that address into the frames the reporter reads.
    from(origin, body) {
      new vm.Script(body, { filename: origin }).runInContext(context)
    },
    // Hands the page's own `error` listener an event, which is the only way to
    // ask what it does with one. Reading the source instead is how a filter
    // gets to be documented, correct and never reached.
    throws(event) {
      for (const handler of listeners.error || []) handler({ preventDefault() {}, ...event })
    },
    // The other door into the collector, and the one a boot that never started
    // comes through.
    rejects(reason) {
      for (const handler of listeners.unhandledrejection || [])
        handler({ preventDefault() {}, reason })
    },
    held() {
      return sandbox.window.__reporter.replay()
    },
    // The document going away and coming back, as a backgrounded tab and as a
    // page frozen into the back/forward cache.
    hidden: () => hideDocument(sandbox, watching),
    shown: () => showDocument(sandbox, watching),
    frozen: () => leavePage(sandbox, watching, listeners),
    thawed() {
      sandbox.document.visibilityState = 'visible'
      for (const handler of listeners.pageshow || []) handler({})
      for (const handler of watching.visibilitychange || []) handler({})
    },
    /**
     * Asks for something through the page's own wrapped `fetch` and hands back
     * the two ways the network can end it. Nothing is decided at the asking:
     * a test hides the document, restores it, and only then fails the request,
     * because that is the order the fault happens in on a phone.
     */
    asks(address) {
      const answer = sandbox.window.fetch(address)
      // The wrapper rethrows what it was handed, which is the site's own code
      // catching it in a browser and this process's unhandled rejection here.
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

// In a browser an injected script's stack ends at its own top level. Left
// alone, the VM splices this process's frames on underneath -- a `file://`
// address no page can ever see, which would put a non-extension scheme in front
// of the test and pass this file for the wrong reason.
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

// An app that opens a link in its own web view injects its scripts the way an
// extension does, and WebKit names those frames `user-script:` -- a scheme with
// no authority behind it, so the pattern that reads `scheme://` matches nothing
// in a stack made entirely of them and rules the whole thing the site's. #631
// was that: a bridge inside an in-app browser announcing its own version change
// on the home page, off a paid ad, every frame reading `user-script:804:...`
// and not one of them naming this site.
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

// And the direction that matters more. A stack the site wrote carries `://` in
// it, so nothing above may swallow it on its way past.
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

// `console.assert` files through the same door and was the same dead end.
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

/* ----------------------------------------------------------------------- *
 * The throw the browser refuses to describe.
 * ----------------------------------------------------------------------- */

// A script from another origin, fetched without `crossorigin`, is muted when it
// throws: "Script error.", no file, no line, no error object. There is nothing
// in it to act on and there never will be, so it is held for a live console
// rather than filed as a fault. #524 was one of these -- `/start`, opened from
// an ad inside an Android in-app browser, reporting those two words and nothing
// else.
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
// The one script on the page that can still mute, named. Google's tag and the
// site's own bundle both carry the attribute and so report in full.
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

// And the direction that matters more. `muted` decides what never reaches the
// collector, so an over-broad one is the reporter going silent on real faults --
// the same failure this file already guards the console path against. An error
// carrying a file is the site's and stays filed, whatever else is true of it.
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

// A muted throw with no candidate on the page is an extension or an in-app
// browser injecting one. Still not the site's, still held, and the empty list
// is the finding rather than a gap in it.
const injected = collector([])
injected.throws(MUTED)
check(
  injected.posted.length === 0 && injected.held().some(entry => entry.kind === 'opaque'),
  'a muted throw with nothing on the page to explain it was filed against the site, so an ' +
    'injected script is being reported as this site breaking'
)

/* ----------------------------------------------------------------------- *
 * The stack that carries no sentence.
 * ----------------------------------------------------------------------- */

// `stack` is not the same property on both engines. V8 heads it with
// `name: message` and puts the frames underneath, so filing the stack files the
// sentence too. WebKit writes the frames alone, so filing the stack on every
// Safari and every iPhone files an address and no account of what happened at
// it -- and the ticket title is drawn from the message.
//
// #529 was one of these: an unhandled rejection off Applebot whose entire
// reported content was `@https://taylor.website/services:101:32`, over the
// Error below. The boot builds that sentence deliberately, to say which of its
// three failures this was and to repeat what the engine said, and all of it was
// dropped on the way to the queue.
//
// It reads correct from a desk, which is the reason it stood: the same fault
// off Chrome arrives complete, so the reporter looks right on the machine
// anybody would check it on and is empty on half the traffic.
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

// And the engine that already said it. V8 puts the message at the head of the
// stack itself, so a head added there regardless would file it twice over.
const chrome = collector()
chrome.rejects(new Error('The page could not start: TypeError: Failed to fetch'))
check(
  (String((chrome.posted[0] || {}).message || '').match(/could not start/g) || []).length === 1,
  'a rejection off V8 is filed with its message twice, because a head was put back on a stack ' +
    'that already carried one'
)

// A thrown value with a stack and nothing else on it is most of what arrives
// from a minified bundle, and it still reports exactly as it did.
const bare = collector()
bare.rejects({ stack: 'TypeError: e.plan is undefined\n  at https://www.taylorurl.com/a.js:1' })
check(
  /e\.plan is undefined/.test((bare.posted[0] || {}).message || ''),
  'a rejection carrying only a stack stopped reporting what that stack said'
)

/* ----------------------------------------------------------------------- *
 * The extension failure that arrives with no stack to judge.
 * ----------------------------------------------------------------------- */

// An extension's own faults are ruled out by their frames, and on iOS there are
// none to read. The extension APIs there are a native bridge, so a rejected
// `runtime.sendMessage` comes back as an Error the bridge built rather than one
// a script constructed, and it carries no `stack` at all. `extensionOnly` is
// handed an empty string, finds no scheme in it, and answers no.
//
// #575 was that: `Invalid call to runtime.sendMessage(). Tab not found.`, off an
// iPhone on the home page, filed against this site over a content script still
// talking to a background page that had gone. Safari hands that rejection to the
// page rather than keeping it in the extension's world, so nothing arranged here
// stops it arriving -- only the message names whose failure it is.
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

// The message alone is never the verdict. A stack is the better evidence
// wherever there is one, and a site frame under a sentence that merely quotes an
// API name is still the site's to answer for.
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

// And a stackless failure that names no extension API is the site's as it always
// was. The boot builds exactly one of these.
const stackfree = collector()
stackfree.rejects(stackless('The page could not start: TypeError: Failed to fetch'))
check(
  stackfree.posted.length === 1,
  'a stackless rejection off the site’s own boot was held rather than filed, so the one path a ' +
    'page that never started reports through has gone quiet'
)

/* ----------------------------------------------------------------------- *
 * The loader host that serves two different things.
 * ----------------------------------------------------------------------- */

// The page writes one script tag to `googletagmanager.com`, for its own
// account. Google's library then loads a second container off the same host for
// every other account configured on the page, at an address carrying the `cx`
// and `gtm` chain parameters the page never writes. Blocked, that second one
// arrives here looking exactly like the site's own loader failing -- same host,
// same path -- and #549 was one of them, filed off `/unsubscribe` against a
// site that was working.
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

// The tag the site writes itself is the site's own wiring, and it still
// reports - but not from here. One failure read on its own cannot tell a
// library that stopped being served from a reader who refuses the host, so this
// listener holds it and the block that wrote the tag decides, once it knows
// what became of the other one. The two checks below are that verdict.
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

// And with no list to answer from there is no answer, so the loud reading
// stands. A page whose tag block never ran reports the host exactly as it did
// before any of this.
const unknown = collector(TAG_SCRIPTS)
unknown.throws(
  scriptFailure('https://www.googletagmanager.com/gtag/js?id=AW-1841574&cx=c&gtm=4e69')
)
check(
  unknown.posted.length === 1,
  'a page that recorded no tags of its own went quiet on a loader host anyway, so the filter ' +
    'is guessing where it has nothing to compare against'
)

/* ----------------------------------------------------------------------- *
 * Which of the two things a failed tag was.
 * ----------------------------------------------------------------------- */

// The verdict itself, asked of the block that actually writes the tags. Reading
// the reporter alone would only ever show these failures being held, which is
// half the rule and the harmless half -- a change that stopped filing the real
// absence would pass every check above this line while the site quietly lost
// the one report on this host that was ever worth having.
const loader = scripts.find(source => source.includes('__siteTags = []'))
if (!loader) {
  fail('the page no longer carries the block that writes its tags')
  process.exit(1)
}

/**
 * Stands the tag block up, fetches its tags, and hands back a way to answer
 * each one. Nothing here is a browser: `document.head` collects the script
 * elements the block appends, and answering one runs the handler the block hung
 * on it.
 */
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
  // The reporter block runs after this one in the page and is long since up by
  // the time a tag settles, so the doors it opens are here from the start.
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
  // A reader's first touch is what fetches them on a page carrying no click
  // identifier, and a scroll counts, so this is the ordinary arrival. An
  // address carrying click parameters has already fetched them itself.
  if (!search) for (const handler of listeners.pointerdown || []) handler({})
  const settled = new Set()
  return {
    filed,
    kept,
    // The reader tapping through, locking the screen or switching apps, and
    // the reader navigating away.
    hides: () => hideDocument(sandbox, watching),
    leaves: () => leavePage(sandbox, watching, listeners),
    // And back again, with everything on screen saying they never went.
    shows: () => showDocument(sandbox, watching),
    written: sandbox.__siteTags,
    fetched: appended.map(node => node.src),
    // The oldest ask to that host nobody has answered yet. A tag refused for
    // its CORS mode is asked for a second time, so a host can have two requests
    // outstanding and answering the first one again would say nothing about the
    // one actually in flight.
    answer(host, arrived) {
      const node = appended.find(each => each.src.includes(host) && !settled.has(each))
      if (!node) throw new Error(`the page wrote no unanswered tag to ${host}`)
      settled.add(node)
      node.on[arrived ? 'load' : 'error']({})
      return node
    },
    // The second ask, which exists only where the first was refused. A change
    // that stops asking twice leaves nothing here to answer, and that has to
    // reach the check describing it rather than throw out of the suite three
    // checks earlier.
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

// The rule below reads one tag's failure against the other's answer, so it has
// nothing to read at all on a page that writes one tag. A future that drops the
// pixel has to decide what this host reports on its own before it goes.
const wrote = tagLoader()
check(
  wrote.fetched.length === 2 && wrote.written.length === 2,
  'the page no longer fetches two tags from two vendors, so one failure has nothing to be read ' +
    'against and every reader running a blocker files a ticket again'
)

// Both vendors refused in the same instant. Nothing this site does reaches
// Google's CDN and Meta's at once, so this is the reader's blocker or the
// reader's connection, and it is the shape #558 arrived in nine times.
const blocked = tagLoader()
blocked.answer('googletagmanager.com', false)
blocked.again('googletagmanager.com', false)
blocked.answer('connect.facebook.net', false)
check(
  blocked.filed.length === 0,
  'both vendors failed together and a ticket was filed anyway, so every reader running a content ' +
    'blocker is opening one against a site nobody can fix it on'
)

// One gone while the other arrived. That is a real absence on a connection that
// was working, and it is the report this host is worth having.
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
// Worded as the reporter's own resource branch words it. The collector groups
// by the message, so a wording of its own here files one fault under two names
// and starts its history over on every deploy.
check(
  missing.filed[0] &&
    missing.filed[0].message ===
      'Failed to load script: https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%',
  'the loader files a failed tag in words the reporter does not use, so the same fault arrives at ' +
    'the collector under a second name and neither one ever counts a recurrence'
)

// The other direction, which is the same rule and the tag that pays for the ad
// account rather than the property.
const noPixel = tagLoader()
noPixel.answer('googletagmanager.com', true)
noPixel.answer('connect.facebook.net', false)
check(
  noPixel.filed.length === 1 && noPixel.filed[0].message.includes('connect.facebook.net'),
  'the pixel stopped arriving while Google’s tag loaded and nothing was filed, so an audience ' +
    'nobody is reaching reads exactly like an audience nobody clicked'
)

// A verdict is never reached on one answer. Until the second tag has said
// something, the first one failing means nothing either way.
const waiting = tagLoader()
waiting.answer('googletagmanager.com', false)
waiting.again('googletagmanager.com', false)
check(
  waiting.filed.length === 0,
  'a failed tag was filed before the other had answered, so the rule is decided on the half of ' +
    'the evidence that cannot decide it'
)

/* ----------------------------------------------------------------------- *
 * The half a blocker takes and the half it leaves.
 * ----------------------------------------------------------------------- */

// #563, and the reason #558's rule did not hold. Only Google's tag is asked for
// in CORS mode, so anything answering on a vendor's behalf - a blocker's stub, a
// proxy notice, an antivirus re-signing the reply - is refused on that tag and
// loads on Meta's. One down, one arrived: the rule above reads that as a real
// absence, and this reader files it on every visit.
//
// The second ask is what separates a refused CORS mode from a missing library,
// and a tag that arrives on it is a tag this reader gets to keep.
const substituted = tagLoader()
substituted.answer('googletagmanager.com', false)
substituted.again('googletagmanager.com', true)
substituted.answer('connect.facebook.net', true)
check(
  substituted.filed.length === 0,
  'the analytics tag was refused for its CORS mode, arrived on the plain ask and was filed anyway, ' +
    'so a reader whose proxy or blocker answers for one vendor opens a ticket every time they visit'
)

// And it has to be a different request, or it is the same refusal twice and the
// tag stays lost on exactly the readers this is for.
const asks = substituted.asks('googletagmanager.com')
check(
  asks.length === 2 && asks[0].crossOrigin === 'anonymous' && asks[1].crossOrigin === null,
  'the tag is asked for a second time in the same CORS mode that was just refused, so the ask ' +
    'cannot tell a refused mode from a missing library and recovers nobody'
)

// Meta's tag is not asked for in CORS mode, so it has nothing to fall back to
// and must not be fetched twice.
const pixelOnce = tagLoader()
pixelOnce.answer('connect.facebook.net', false)
check(
  pixelOnce.asks('connect.facebook.net').length === 1,
  'the pixel is fetched a second time after it fails, so a tag that was never asked for in CORS ' +
    'mode pays for a retry that can only repeat its own failure'
)

// The library genuinely gone still reports, which is the whole reason this host
// was ever left reportable. Neither ask arrives, and the pixel does.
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

/* ----------------------------------------------------------------------- *
 * The tag the phone took away.
 * ----------------------------------------------------------------------- */

// The third thing one tag failing while the other arrived can mean, and the one
// none of #549, #558 or #563 was looking at. All three asked how the tag was
// refused; none asked whether the reader was still on the page while it was
// outstanding. A script still in flight when the document is taken off the
// screen is torn down by the system and fires `error` exactly as a missing
// library does, so a reader who taps through files a fault against a site that
// was working - and files it again on the next visit, which is what this
// fingerprint coming back four times against a healthy page looks like.
//
// The reporter has read every failed `fetch` this way since #455. The tag block
// is the one caller into it that never did.

// The ticket's own sequence. An ad click takes the fast path, so both asks go
// out in the page's first moment; the lighter pixel lands, the reader navigates,
// and both of Google's asks are cancelled under them.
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

// Backgrounding a phone hides the document and suspends the web view under it,
// which kills what was in flight without ever firing `pagehide`.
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

// The direction that matters most, and the reason none of the above may be
// written as a mute. A reader who stayed on the page the whole time still files,
// worded exactly as before, so a library that has genuinely stopped being served
// reaches the queue on this same fingerprint.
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

// The reader who came back. A document hidden and shown again during the ask
// has still had its requests torn down, and everything on screen by the time the
// handler runs says it never went anywhere.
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

/* ----------------------------------------------------------------------- *
 * The request the phone took away.
 * ----------------------------------------------------------------------- */

// A request still in flight when the document is taken off the screen is torn
// down by the system, and WebKit words that as a plain `TypeError: Load
// failed` -- the same sentence an endpoint that will not answer produces. The
// difference is not in the error, it is in where the document was while the
// request was outstanding, and that has to be read across the life of the
// request rather than at the end of it: a frozen page runs no handlers, so the
// rejection lands on the way back, once everything on screen says the reader
// never went anywhere.
//
// The old call desk is where this concentrated, because it kept polling while
// the tab was hidden, and #455, #457 and #553 were all this. Any request that
// can be in flight when the page goes away is the same case, so the endpoint
// named here is just one the console asks.
const DESK = '/api/calls-admin'

// First the direction that matters most, and the reason none of the rest may
// be written as a mute. A request asked for on screen, answered on screen and
// failing there has a reader in front of it who just watched it fail.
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

// The page frozen into the back/forward cache and brought back. `pagehide`
// fired, `pageshow` put the flag down again, and only then was the failure
// delivered -- the exact sequence that let this fault back through after it
// was fixed.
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

// And the same teardown without the event that used to be the whole test.
// Locking an iPhone or switching apps hides the document and lets the system
// suspend the web view under it; nothing is frozen and nothing is unloaded, so
// `pagehide` never fires.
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

// A request the page asked for while it was already away, which is what the
// desk's beat does for as long as it is holding a number.
const away = collector()
away.hidden()
const whileAway = away.asks(DESK)
await whileAway.loses()
check(
  away.posted.length === 0,
  'a request issued while the document was off screen was filed as a fault, so a console left ' +
    'holding a number reports one every time the phone sleeps'
)

// The direction that keeps the guard honest. An endpoint that answers badly
// has answered: the document was there to receive it, whatever it did in
// between, and a 500 is the site breaking in a way no teardown explains.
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

// What a boundary announces has to name the file that failed.
//
// React announces every error a boundary catches by writing the error itself
// to `console.error`, and the wrapper above captured its own frames for it -
// which are the announcement, the anonymous microtask in
// `utils/errors/CaughtErrorUtility`, and never the throw. So a chunk whose body would
// not parse was filed under the column of the line that reported it: #879
// resolved one of those by hand to establish that much, and #921 arrived two
// days later with the identical column and nothing in it to work from. The
// error passed alongside has carried its own stack the whole time.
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

// And a recovery has to name what it recovered from.
//
// React retries a concurrent render that threw by rendering the whole root
// synchronously, and when that pass succeeds it reports `Error(..., { cause:
// thrown })` through `reportError` - so it reaches this page as an uncaught
// error whose stack is the scheduler handing the work back. #920 was that,
// filed in the same second as #921, which was its cause: between them two
// tickets named one chunk's parse failure and neither named the chunk.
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

/* ----------------------------------------------------------------------- *
 * The tracker nobody ever asked twice for.
 * ----------------------------------------------------------------------- */

// #2054, and the one fragile asset on the page that had none of the three
// arrangements above. A picture counts `data-retry` down; a stylesheet has
// `__sheetLost`; the ad tags are asked again without CORS and read where the
// reader was. The traffic tracker had nothing: one `error` and the reader's
// traffic was gone for good and a ticket was filed, from the reporter's plain
// resource branch, on the first ask.
//
// Everything that made the ad tags file wrongly applies to it harder. It is
// cross-origin and asked for in CORS mode, so anything replying on the host's
// behalf is refused whatever the body was; its host is somebody else's and its
// path says `analytics-tracker`, which is two of the commonest tokens on a
// filter list; and it is `defer`, so it is outstanding through the page's first
// moment, which is the one a reader is most likely to tap through. Thirty-seven
// reports behind one fingerprint, against a function answering 200 to every
// request that reached it, and #462 closed the first of them no-defect.
const TRACKER = PAGE.match(/<script[^>]*analytics-tracker[^>]*>/)
if (!TRACKER) {
  fail('the page no longer carries the traffic tracker tag')
  process.exit(1)
}
const TRACKER_SRC = (TRACKER[0].match(/src="([^"]*)"/) || [])[1]

// The tag has to hand its own failure to the recovery, and be marked so the
// reporter knows the verdict is not its to reach yet. Either one missing and the
// first ask files again exactly as it did before.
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

// The address this site serves the same file from, rewritten onto the tracker
// in `vercel.json`. Same origin, so a request for it has a status that can be
// read - which is the whole of what the opaque ask at the tracker's own address
// could not give.
const FIRST_PARTY = '/site/measure.js'
// What this site answers that address with when all is well.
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

/**
 * Stands the tracker recovery up and hands back the ways its two asks can end.
 * `document.head` collects what it appends, exactly as the tag loader above
 * does, and the reporter's doors are open from the start because that block runs
 * earlier in the page than this one.
 */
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
  // The plain request the recovery ends on, handed back unanswered so each
  // check can answer it the way the reader it is about would have. A browser
  // with no `fetch` at all gets the door the page gives it, which is none.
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
        // An answer came back, and what it was is the caller's to choose. The
        // default is the one the site serves: the tracker itself, 200, from
        // this origin.
        answers: (response = SERVED) => {
          answer(response)
          return answered.then(
            () => {},
            () => {}
          )
        },
        // Nothing came back at all, which is what a filter list rule, an
        // extension's own block and a resolver answering nothing look like
        // alike.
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
  // The tag as the parser built it, carrying what the tracker configures itself
  // from. The recovery is inline immediately above it, so it is already up by
  // the time this can fail.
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
    // The first ask failing, which is what the tag's own `onerror` does.
    refused: () => sandbox.window.__trackerLost(tag),
    // The second, which exists only where the first was refused.
    again: () => appended[0] && appended[0].on.error({}),
    // And the third, at this site's own origin, which exists only where the
    // second was refused too.
    firstParty: () => appended[1] && appended[1].on.error({}),
    // The third ask arriving, which is the recovery this is for: the reader
    // whose browser refuses the tracker's host, or refuses a script from it,
    // gets the same file from the site they are reading and is measured.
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

// The reader this is for, and the reason it is a recovery rather than a mute.
// A proxy notice, an antivirus re-signing the reply or a blocker's stub is
// refused for its CORS mode alone; asked plainly the same file arrives and
// measures them. They block nothing and were going unmeasured on every visit.
const refused = trackerLoader()
refused.refused()
check(
  refused.asks().length === 1 && refused.filed.length === 0 && refused.kept.length === 0,
  'the tracker was not asked for a second time after its first ask was refused, so a reader whose ' +
    'proxy or antivirus answers for the host stays unmeasured and files a ticket every visit'
)

// And it has to be a different request, or it is the same refusal twice.
const second = refused.asks()[0]
check(
  second.crossOrigin === null && second.src === TRACKER_SRC,
  'the tracker is asked for a second time in the CORS mode that was just refused, so the ask ' +
    'cannot tell a refused mode from a file that has gone and recovers nobody'
)

// A tracker that loads and then measures nothing looks exactly like a recovery
// that worked, and would be found in the traffic figures weeks later.
check(
  second.getAttribute('data-site') === 'taylorurl' &&
    second.getAttribute('data-ignore') === '/console,/login',
  'the second ask drops the attributes the tracker configures itself from, so it loads and then ' +
    'records nothing, and a recovery that measures nobody reads exactly like one that worked'
)

// Marked like the tag it stands in for, or the reporter files its failure from
// the resource branch before the verdict below is ever reached.
check(
  second.hasAttribute('data-tracker'),
  'the second ask is not marked for the reporter to hold, so its failure is filed from the ' +
    'resource branch and the departure check never gets to see it'
)

// Both asks at the tracker's own host refused in front of a reader who never
// left, and nothing is filed on it: the reader is asked for one more time, from
// this site's own origin. That ask is the recovery. A rule that refuses the
// tracker refuses it for its host or for being a script from that host, and
// neither reaches a first-party path - so the file arrives, the tracker runs,
// and a reader who has gone unmeasured on every visit is measured.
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
// A tracker that loads and then measures nothing looks exactly like a recovery
// that worked.
check(
  ownOrigin.getAttribute('data-site') === 'taylorurl' &&
    ownOrigin.getAttribute('data-ignore') === '/console,/login' &&
    ownOrigin.hasAttribute('data-tracker'),
  'the first-party ask drops the attributes the tracker configures itself from, so it loads and ' +
    'then measures nothing while the page reads as recovered'
)

// The whole point of it, and the one case that files nothing anywhere: the file
// arrives from this site and the reader is counted.
const measured = trackerLoader()
measured.refused()
measured.again()
measured.arrives()
check(
  measured.filed.length === 0 && measured.kept.length === 0 && measured.probes().length === 0,
  'the tracker arriving from this site\u2019s own origin still ends in a report or a held ' +
    'failure, so a recovery that worked is filed as a fault'
)

// Three script asks refused in front of a reader who never left is still two
// faults, and the last question is what tells them apart. It is asked at the
// first-party address and not at the tracker's own, because that is the one
// whose status can be read.
//
// #2063 asked the tracker's own address opaquely and read "something came back"
// as "the file is there, so this is the site's fault". An opaque answer carries
// no status, and a reader refusing the request for being a `script` - uBlock's
// `$script`, an extension rule matched on `resourceTypes`, an enterprise
// category - lets a plain `fetch` at that same address straight through. So the
// probe answered, the report was filed, and it was filed again on the next
// visit, against a function that had served that same reader the whole file
// seconds earlier.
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

// The script coming back 200 from this site's own origin, with three script
// asks refused: the file is being served and this browser will not run it.
// Nothing in the repository can change that, and filing it accuses a file that
// is answering everybody else.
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

// And the one report on this address that was ever worth having. The file has
// stopped being served, this site says so with a status that can be read, and
// the wording is the reporter's own resource branch to the character - the
// collector groups by the message, and a wording of its own here would split
// one fault into two and start this fingerprint's history over.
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

// A 200 that is not the script is the same answer. This site answers an address
// it does not know with the app's own HTML at 200, so a rewrite that had been
// removed or misdirected would read as a healthy file on a status alone, and
// every report on a tracker that had genuinely gone would be held forever.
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

// And nothing back at all cannot accuse anything either. It is held for the
// live console and not filed against a file that has gone nowhere.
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

// A browser with no `fetch` has no such question to ask, and an unanswerable
// question is not a reason to stop reporting. The verdict there is the one it
// was before the plain request existed.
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

// The reader who tapped through. A `defer` script is outstanding through the
// page's first moment, and one torn down by the system fires `error` exactly as
// a file that has gone does.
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

// Backgrounding a phone hides the document and suspends the web view under it,
// which kills what was in flight without ever firing `pagehide`.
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

// And the reader who came back, with everything on screen by the time the
// handler runs saying they never went anywhere.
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

// The reporter's side of the same arrangement. While the recovery owns the
// verdict, a marked ask is held here and not filed.
const marked = collector(undefined, undefined, true)
const markedTag = scriptElement({ 'data-tracker': '' })
markedTag.src = TRACKER_SRC
marked.throws({ target: markedTag })
check(
  marked.posted.length === 0 && marked.held().some(entry => entry.kind === 'recovering'),
  'the reporter files a marked tracker ask from its resource branch, so the first refusal is a ' +
    'ticket again however many times the recovery goes on to ask'
)

// Loud where there is nothing to ask again. A page whose recovery block did not
// run has no such function, so nothing is going to retry and nothing else is
// going to file, and the tag reports for itself exactly as it did before #2054.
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

// The two wordings cannot be allowed to drift, and this is the only place both
// are produced. The collector groups by the message, so a wording of the
// recovery's own would file one fault under two names and start its history
// over on the next deploy - and this fingerprint's history is the only reason
// anybody read past #462, which closed the first sighting no-defect.
check(
  trackerGone.filed[0] &&
    unrecovered.posted[0] &&
    trackerGone.filed[0].message === unrecovered.posted[0].message,
  'the recovery files a lost tracker in different words from the reporter’s own resource branch, ' +
    'so one fault reaches the collector under two names and neither ever counts a recurrence'
)

// And the mark is the whole of the question, so the rest of the page's scripts
// report exactly as they always have.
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
