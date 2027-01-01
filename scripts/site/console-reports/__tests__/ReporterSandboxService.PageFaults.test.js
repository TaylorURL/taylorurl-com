import { expect as check } from '../../../harness/CheckRunnerService.js'
import { collector } from '../ReporterSandboxService.js'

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
