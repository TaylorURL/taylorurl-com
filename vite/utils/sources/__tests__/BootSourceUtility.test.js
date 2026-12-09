#!/usr/bin/env node
// Checks that a hashed file deleted by a deploy cannot break a page that was already open.
// Run with: npm run check:chunk-recovery
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { wait } from '../../../../lib/utils/time/WaitUtility.js'
import { bootSource } from '../BootSourceUtility.js'
import { SHEET_HANDLER, sheetRecovery, sheetSource } from '../SheetSourceUtility.js'
import { cases, expect as check, fail, finish } from '../../../../scripts/harness/checks.js'
import { filesUnder } from '../../../../scripts/harness/files.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const APP = path.join(ROOT, 'src')

// Route chunks are the page itself, so a reload is the right recovery for them.
const ROUTES = 'src/services/routes/ViewLoaderService.js'

// Where the retry is built, and the only place `lazy` itself belongs.
const RETRY = 'src/utils/loading/LazyWithRetryUtility.js'

let read = 0

// The line rules count as three checks, not one per line, so the total stays readable.
function sweep(ok, complaint) {
  read += 1
  if (!ok) fail(complaint)
}

const swept = filesUnder(APP, /\.jsx?$/)
  .filter(file => !file.includes('/__tests__/'))
  .map(file => ({
    name: path.relative(ROOT, file),
    source: readFileSync(file, 'utf8'),
  }))

// Comment lines are skipped, so docs that describe the banned patterns are not flagged.
const PROSE = /^\s*(\*|\/\/|\/\*)/

for (const { name, source } of swept) {
  const lines = source.split('\n')

  lines.forEach((line, index) => {
    const where = `${name}:${index + 1}`
    if (PROSE.test(line)) return

    // Only the retry utility may call `lazy` directly, because it wraps it.
    sweep(
      name === RETRY || !/(?<![A-Za-z])lazy\(\s*(\(\)|async)/.test(line),
      `${where} asks for a chunk with a bare lazy(), which cannot ask twice — use lazyWithRetry`
    )

    // An `import()` inside a handler leaves its rejection unhandled.
    sweep(
      !/on[A-Z][A-Za-z]*={/.test(line) || !/import\(/.test(line) || /warm\(/.test(line),
      `${where} starts an import() in a handler that nobody holds, so a deleted chunk is filed as a fault a reader met — pass it to warm()`
    )

    sweep(
      !/^\s*import\(/.test(line),
      `${where} starts an import() as a statement, so its rejection has nowhere to go — pass it to warm()`
    )
  })

  const mountsChunk = /=\s*lazyWithRetry\(/.test(source)
  if (mountsChunk && name !== ROUTES) {
    check(
      /QuietBoundary/.test(source),
      `${name} mounts a chunk with no QuietBoundary, so its failure reloads the page it decorates`
    )
  }
}

check(swept.length > 200, 'the sweep did not read the app')

// Pieces handed to LateChrome count as covered, so LateChrome itself must hold a real QuietBoundary.
const COVERED = /QuietBoundary|LateChrome/
for (const [file, piece] of [
  ['src/components/chrome/Layout.jsx', 'the assistant and the section marks'],
  ['src/components/app-shell/LateChrome.jsx', 'everything that arrives after its page'],
  ['src/components/navigation/Navigation.jsx', 'the search panel'],
]) {
  const found = swept.find(entry => entry.name === file)
  check(Boolean(found), `${file} has moved, and ${piece} is what this was watching`)
  if (found) {
    check(
      file.endsWith('LateChrome.jsx')
        ? /QuietBoundary/.test(found.source)
        : COVERED.test(found.source),
      `${piece} can reload the page underneath a reader when a deploy deletes its chunk`
    )
  }
}

// Turning off the build probe (`renews: false`) is what turns off the reload for decorative pieces.
const ladderSource = readFileSync(path.join(ROOT, RETRY), 'utf8')
check(
  /renews = true/.test(ladderSource),
  'lazyWithRetry has no `renews` option, so every caller takes the reload whether a new document helps its piece or not'
)
check(
  /if \(renews && !checked\)/.test(ladderSource),
  'the build probe is fired regardless of `renews`, so a piece that may not reload still pays for the question and still reaches renew()'
)

// Read, not run: these checks are about a timer, and running it would mean waiting for it.
const renewing = swept.find(entry => entry.name === 'src/components/app-shell/LateChrome.jsx')
if (renewing) {
  check(
    /setTimeout\(/.test(renewing.source),
    'a piece of chrome that gave up is offered again only when the reader goes somewhere, so one that failed on the page they stay on is gone for the whole visit'
  )
  check(
    /moved/.test(renewing.source) && /waited/.test(renewing.source),
    'the renewal on a move and the renewal on a wait are counted off one budget, so the timer takes the pass the reader who does move would have had'
  )
  check(
    /clearTimeout\(/.test(renewing.source),
    'the wait before offering a piece again is never cleared, so a piece that has already come back is fetched a second time'
  )
}

// React logs a caught error to console.error at once, so the root and the piece must both claim it,
// or a piece that recovered is still reported as a fault.
const rooting = readFileSync(path.join(ROOT, 'src/main.jsx'), 'utf8')
check(
  /onCaughtError/.test(rooting),
  'the root leaves a caught error for React to announce, so a piece with a recovery above it files a fault before the recovery has run'
)
// React also reports a recovered concurrent render through reportError, so without onRecoverableError one failure files two tickets.
const announcing = readFileSync(path.join(ROOT, 'src/utils/errors/CaughtErrorUtility.js'), 'utf8')
check(
  /onRecoverableError/.test(rooting),
  'the root leaves a render React recovered from for React to announce, so a failure a boundary already absorbed is filed a second time as an uncaught error naming the scheduler'
)
check(
  /export function onRecoverableError/.test(announcing) && /\.cause/.test(announcing),
  'the recovery notice reports itself rather than the failure it recovered from, so the ticket carries a paragraph about rendering and nothing about what broke'
)
check(
  /const announced = new WeakSet\(\)/.test(announcing) &&
    /announced\.has\(error\)/.test(announcing),
  'nothing holds the two announcements of one failure together, so a single chunk files two tickets and neither one names it'
)
if (renewing) {
  check(
    /claimCaught\(/.test(renewing.source),
    'a piece that is about to be offered again does not claim the failure, so it is filed at the first pass rather than when the attempts are spent'
  )
  check(
    /console\.error\(/.test(renewing.source),
    'nothing reports the piece that never came back, so a reader left without it leaves no ticket at all'
  )
}

// A failed search press needs a fresh lazy copy built with `after`, or every later press gets the same cached rejection.
const searchPanel = swept.find(entry => entry.name === 'src/components/navigation/Navigation.jsx')
if (searchPanel) {
  check(
    /lazyWithRetry\([A-Za-z]/.test(searchPanel.source),
    'the search is one lazy copy made once, so a press that fails is the last attempt this document can make - build it from a named loader so a renewal can make a second'
  )
  check(
    /after: searchCause\.current/.test(searchPanel.source),
    'the renewed search copy is built without `after`, so it opens at the address the last press already failed at and the module map answers it with nothing sent'
  )
  check(
    /claimCaught\(/.test(searchPanel.source),
    'the search does not claim its failure, so a press the next one would have answered is filed as a fault before that press has happened'
  )
  check(
    /console\.error\(/.test(searchPanel.source),
    'nothing reports a search that never came back, so a reader left without it leaves no ticket at all'
  )
}

// resolveArrival imports the route before hydration with no retry. The browser caches a failed import URL for the life of the page,
// so the failure is handed to the ladder via `after`. Read, not run: node's loader does not cache failures the way browsers do.
const arriving = swept.find(entry => entry.name === ROUTES)
if (arriving) {
  check(
    /Promise\.allSettled/.test(arriving.source),
    'one route chunk failing rejects the whole arrival, so the modules that did arrive are thrown away and hydration goes back to the lazy copy for all of them'
  )
  check(
    /failedOnArrival\.set\(/.test(arriving.source),
    'the pre-hydration import swallows its rejection, so the built address it has just poisoned in the module map is handed to the ladder as a rung to spend'
  )
  check(
    /after: \(\) => failedOnArrival\.get\(/.test(arriving.source),
    'the lazy copy is built without `after`, so it opens at the address the arrival already failed at and the map answers it with nothing sent'
  )
  // `after` must be a function read at mount; a value read when the map is built is always empty.
  check(
    /after: \(\) =>/.test(arriving.source) &&
      /typeof after === 'function'/.test(readFileSync(path.join(ROOT, RETRY), 'utf8')),
    '`after` is read when the view map is built rather than when the view mounts, which is before the arrival has asked for anything, so it is always empty'
  )
}

// Outages last 2-3 seconds, so the route ladder's last attempt must wait past that. Read, not run: it checks a timer.
const laddering = swept.find(entry => entry.name === RETRY)
if (laddering) {
  const waiting = /const WAIT_MS = (\d+)/.exec(laddering.source)
  check(
    Boolean(waiting),
    'the route chunk asks three times inside eleven hundred milliseconds and stops, so a reader who lost it to an outage lasting two or three seconds is on the error screen with the file answering'
  )
  check(
    Boolean(waiting) && Number(waiting[1]) >= 3000,
    `the route chunk's last attempt is ${waiting ? waiting[1] : '?'}ms out, which is still inside what these outages measure`
  )
  check(
    /waits/.test(laddering.source) && /await wait\(.*waitMs/.test(laddering.source),
    'the long wait is declared and never spent, so the ladder still ends where the quick pair does'
  )

  // A chunk that fails to parse fails the same at every address and in every document, so the ladder stops at once and never reloads.
  check(
    /function parseFailure/.test(laddering.source),
    'the ladder cannot tell a chunk the engine refused to parse from a request that did not land, so it spends every rung and the long wait on a failure that is refused identically every time'
  )
  check(
    /if \(parseFailure\(error\)\) throw error/.test(laddering.source),
    'a chunk that will not parse is carried down the ladder and into the build probe, so the reader waits out the rungs and can be reloaded for an error a newer document throws too'
  )

  // /assets/ is cached as immutable for a year, errors included, so retry addresses need a per-document random token
  // or the next visit is answered from cached refusals. Read, not run: the file pulls in React.
  const drawn = /const ([A-Z_]+) = Math\.random\(\)/.exec(laddering.source)
  check(
    Boolean(drawn),
    'every document climbs the route chunk ladder at the same four addresses, so a reader whose first visit cached the refusals is answered out of that cache forever'
  )
  const minting = /searchParams\.set\('retry',([^)]*)\)/.exec(laddering.source)
  check(
    Boolean(drawn) && Boolean(minting) && minting[1].includes(drawn[1]),
    'the retry address is numbered and nothing more, so it is the same address the last document asked at'
  )

  // The browser words a torn-down request the same as a missing file, so attempts made while the page is hidden or closing don't count.
  check(
    /__reporter/.test(laddering.source) && /FORGIVEN/.test(laddering.source),
    'the ladder spends a rung on a request the document was torn down under, which files a fault against a file that is answering'
  )
  check(
    /function onScreen/.test(laddering.source) && /await onScreen\(\)/.test(laddering.source),
    'a forgiven attempt is asked again straight away rather than when the document is back, so it fails again for the same reason and the forgiveness buys one more refusal'
  )

  // The reporter in index.html must publish these, because nothing under src can see inside its closure.
  const published = readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  check(
    /left: function \(\) \{\s*return departures/.test(published),
    'the departure count stays inside the reporter, so the chunk ladder cannot tell a torn-down request from a missing file'
  )
  check(
    /away: offscreen/.test(published),
    'nothing publishes whether the document is off screen, so a forgiven attempt has nothing to wait on'
  )

  // `visibilityState` can stay visible while a tab closes, but `pagehide` fires every time, so the ladder must also ask `leaving`.
  check(
    /leaving: function \(\) \{\s*return unloading/.test(published),
    'the reporter keeps whether the document is on its way out to itself, so the chunk ladder reads a dismantling document as one that is still here'
  )
  check(
    /reporter\.leaving/.test(laddering.source),
    'the ladder asks only whether the document is hidden, so a document torn down without its visibility turning spends the whole ladder inside the teardown and files a fault against a file that is answering'
  )

  // After a deploy the old hashed files are gone for good, so the ladder checks once whether the served entry changed and reloads instead of retrying.
  check(
    /async function superseded/.test(laddering.source) &&
      /await superseded\(\)/.test(laddering.source),
    'the ladder treats a build that has been replaced as an outage it can wait out, so it spends every rung on a file that has been deleted and files the failure against an address no deploy still carries'
  )
  check(
    /script\[type="module"\]\[src\]/.test(laddering.source),
    'nothing reads the entry this document was served with, so there is no way to ask whether its build is still the one being served'
  )

  // Prerendered pages boot inline with no script src, so the probe must read the entry from modulepreload.
  check(
    /link\[rel="modulepreload"\]\[href\]/.test(laddering.source),
    'the build probe reads the entry only off a script src, which no document this site serves has, so it can never fire'
  )
  check(
    /cache: 'no-store'/.test(laddering.source),
    'the build probe is allowed to read its own answer out of the cache, so a superseded document is told it is current by the very document that superseded it'
  )
  check(
    /function renew/.test(laddering.source) && /return renew\(error\)/.test(laddering.source),
    'a superseded build is thrown rather than reloaded, so the recovery arrives through the boundary and the console carries a fault against a file the deploy deleted on purpose'
  )
  check(
    /new Promise\(\(\) => \{\}\)/.test(laddering.source),
    'the pass settles after asking for the reload, so the boundary draws over a document that is already being replaced'
  )
  // A piece that does not reload still uses the probe, so a chunk the deploy deleted on purpose is not reported.
  check(
    /if \(!renews && !checked && \(await superseded\(\)\)\) claimCaught\(lastError\)/.test(
      laddering.source
    ),
    'a piece that leaves reports a chunk the deploy deleted as a fault the reader met, so every release files one no address can recover and no later report can ever join'
  )
  check(
    /from '@utils\/errors\/CaughtErrorUtility'/.test(laddering.source),
    'the ladder has no way to say a failure is accounted for, so anything it decides about one is already filed by the time a boundary catches it'
  )
  check(
    /recentlyReloaded/.test(laddering.source) && /markReloaded/.test(laddering.source),
    "the ladder keeps a reload budget of its own, so a chunk that stays broken can spend the boundary's reload and its own and trap the tab in a loop"
  )
  // Once the reload is spent, renew must throw so the error screen shows instead of the loading state forever.
  const renewal = laddering.source.slice(
    laddering.source.indexOf('function renew('),
    laddering.source.indexOf('export function warm')
  )
  check(
    /recentlyReloaded\(\)\) throw reason/.test(renewal),
    'a pass that finds the reload already spent still returns a promise that never settles, so the reader is held on the loading state for the rest of the visit with no screen to act on'
  )
  check(
    !/if \(typeof window !== 'undefined' && !recentlyReloaded\(\)\)/.test(renewal),
    'the reload is asked for inside a condition whose other branch holds forever, which is the arrangement that stranded the reader'
  )

  // The boundary and the ladder must share one reload guard.
  const guard = readFileSync(path.join(APP, 'utils/loading/ReloadGuardUtility.js'), 'utf8')
  check(
    /taylorurl:chunk-reload-at/.test(guard),
    'the shared reload guard does not name the key the boundary has always written, so an upgraded document starts its budget over'
  )
  const boundary = readFileSync(path.join(APP, 'components/app-shell/ErrorBoundary.jsx'), 'utf8')
  check(
    /from '@utils\/loading\/ReloadGuardUtility'/.test(boundary) && !/sessionStorage/.test(boundary),
    'the boundary keeps its own copy of the reload guard, so the two callers each hold a budget and a broken chunk gets two reloads instead of one'
  )
}

// The search is the one chunk a reader asks for by name, so its failure must show a toast telling them to reload.
const searching = swept.find(entry => entry.name === 'src/components/navigation/Navigation.jsx')
if (searching) {
  const named = /onFail={\s*([A-Za-z_$][\w$]*)\s*}/.exec(searching.source)
  check(
    Boolean(named),
    'the search panel hands its failure to an inline handler, so there is nowhere for it to say anything — give it a named one'
  )
  if (named) {
    const opens = searching.source.indexOf(`const ${named[1]} =`)
    const closes = searching.source.indexOf('\n  }', opens)
    check(
      opens !== -1 && closes !== -1 && searching.source.slice(opens, closes).includes('toast('),
      'a press on the search that cannot be answered closes the bar and says nothing, and every press after it fails the same way — the reader is never told that reloading is what brings it back'
    )
  }
}

// Retry markers change on every attempt, so the reporter strips them before filing, or one missing file becomes many separate faults.
const PAGE = readFileSync(path.join(ROOT, 'index.html'), 'utf8')

function lift(name) {
  const opens = PAGE.indexOf(`function ${name}(`)
  if (opens === -1) return null
  let depth = 0
  for (let at = PAGE.indexOf('{', opens); at < PAGE.length; at += 1) {
    if (PAGE[at] === '{') depth += 1
    else if (PAGE[at] === '}') {
      depth -= 1
      if (depth === 0) return PAGE.slice(opens, at + 1)
    }
  }
  return null
}

const settling = lift('settled')
check(
  Boolean(settling),
  'the reporter no longer settles an address before filing it, so every retry files a fault of its own'
)

if (settling) {
  const settled = new Function('location', `${settling}; return settled`)({
    origin: 'https://www.taylorurl.com',
    href: 'https://www.taylorurl.com/contact',
  })

  // Every one of these is a real filed message, copied off the ticket it made.
  for (const [said, want] of [
    [
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Pricing-CCU2B7e4.js?retry=4',
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Pricing-CCU2B7e4.js',
    ],
    [
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Aurora-DFW4dklT.js?retry=2',
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Aurora-DFW4dklT.js',
    ],
    [
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp?retry=3',
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp',
    ],
    // The first attempt has no marker and must pass through unchanged.
    [
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp',
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp',
    ],
  ]) {
    check(
      settled(said) === want,
      `a filed report still carries an attempt number: ${settled(said)}`
    )
  }

  // The marker holds a number and a per-browser token. All of it must come off, or each reader files a separate ticket.
  for (const value of ['1.k3n9x', '3.0a7b2c', '2.aaaaaa']) {
    check(
      settled(
        `TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Home-DgqC_Cv8.js?retry=${value}`
      ) ===
        'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Home-DgqC_Cv8.js',
      `a retry address carrying a per-document token files under an address no other reader will ever report: retry=${value}`
    )
  }

  // The marker is the only thing that comes off. A query the site put there for
  // its own reasons is part of which file failed.
  check(
    settled('Failed to load img: https://www.taylorurl.com/a.webp?w=640&retry=2') ===
      'Failed to load img: https://www.taylorurl.com/a.webp?w=640',
    'settling an address takes the rest of its query with it'
  )

  // Other hosts' `retry` params stay, such as the screenshot service's.
  check(
    settled('No answer from https://image.thum.io/get/width/1280/x?retry=1') ===
      'No answer from https://image.thum.io/get/width/1280/x?retry=1',
    "settling reaches an address that is not this site's"
  )

  check(
    settled('Assertion failed: retry=2 was never sent') ===
      'Assertion failed: retry=2 was never sent',
    'settling rewrites text that is not an address'
  )
}

// The live console shows the raw message so the attempt is visible; only the filed copy is settled.
const reporting = PAGE.slice(PAGE.indexOf('function report('), PAGE.indexOf('function flatten('))
check(
  /hold\(kind, message, stack\)/.test(reporting),
  'the live console is now shown the settled message, so it can no longer say which attempt failed'
)
check(
  /message: settled\(/.test(reporting) && /stack: settled\(/.test(reporting),
  'a report is filed without settling its message and stack, so the attempt number is what it is grouped by'
)

// Images that will retry carry `data-retry`, so the reporter holds their errors. It must come off before the last attempt,
// or a capture that is truly missing is never reported.
const FRAME = readFileSync(path.join(APP, 'hooks/mockups/useCaptureLadder.js'), 'utf8')
check(
  /'data-retry':/.test(FRAME),
  'the capture ladder no longer marks the rungs it is still climbing, so a capture fetched on the second ask is filed as a fault the reader met'
)
check(
  /CAPTURE_ASKS - 1 - attempt/.test(FRAME),
  "the capture ladder counts its remaining asks some other way; the attribute has to be gone before the last ask at this site's own file or a missing capture reports nothing"
)
check(
  /left > 0 \? \{ 'data-retry'/.test(FRAME),
  'the capture ladder carries data-retry on a rung with nothing after it, so a capture that has genuinely gone missing is held rather than filed'
)

// Every capture frame must use the shared ladder; a frame that writes its own drifts.
for (const frame of ['views/home/parts/CaptureShot.jsx']) {
  const source = readFileSync(path.join(APP, frame), 'utf8')
  check(
    /useCaptureLadder/.test(source),
    `${frame} draws a capture without the shared ladder, so one dropped request is a fault filed against a file that is answering and a hole in the page the reader keeps`
  )
  check(
    !/portfolioScreenshotServiceUrl/.test(source),
    `${frame} reaches for the screenshot service itself, which is the end of a ladder it is no longer climbing`
  )
}

// On the home page the capture is all the frame holds, so a spent ladder must fall back to a plate, not an empty device.
const PLANE = readFileSync(path.join(APP, 'views/home/parts/CaptureShot.jsx'), 'utf8')
check(
  /CapturePlate/.test(PLANE) && /if \(!source\) return/.test(PLANE),
  'the home page capture frame draws nothing once its ladder is spent, so a capture no address can answer for leaves an empty device beside the claim the work is live'
)
check(
  /setMet\(true\)/.test(PLANE) && /loaded \|\| !met/.test(PLANE),
  "the home page capture frame no longer holds a failed picture transparent, so the browser's broken-image mark stands on the band for as long as the frame waits to ask again"
)

// Outages last 2-3 seconds, so the capture frame must use retryImage's measured waits, not shorter ones of its own.
check(
  /RETRY_WAITS_MS/.test(FRAME) && !/RETRY_DELAY_MS/.test(FRAME),
  "the capture frame names its own retry waits again; they have to come from retryImage's measured ladder or the frame gives up inside the stall that took the first ask"
)
check(
  /CAPTURE_ASKS = RETRY_WAITS_MS\.length \+ 1/.test(FRAME),
  'the capture frame counts its asks apart from the ladder it climbs, so a rung can be added to one without the other and the last wait is spent on an ask that is never made'
)
check(
  /export const RETRY_WAITS_MS/.test(
    readFileSync(path.join(APP, 'utils/loading/RetryImageUtility.js'), 'utf8')
  ),
  'retryImage no longer publishes its waits, so the capture frames have nothing to read and will name their own again'
)

// A `srcset` image needs the ladder to rewrite srcset too, because the browser ignores `src` when srcset has width descriptors.
const SHOT = readFileSync(path.join(APP, 'components/mockups/PaletteShot.jsx'), 'utf8')
check(
  /data-retry=\{String\(RETRY_ATTEMPTS\)\}/.test(SHOT) && /onError=/.test(SHOT),
  'a process shot is drawn with no ladder, so one dropped request takes it off the home page until the reader clears their cache'
)
check(
  /naturalWidth !== 0/.test(SHOT),
  'a process shot that settled before React attached its handler is never read, and these routes are rendered to markup at build time, so that race is lost often rather than rarely'
)
const LADDER = readFileSync(path.join(APP, 'utils/loading/RetryImageUtility.js'), 'utf8')
check(
  /getAttribute\('srcset'\)/.test(LADDER) && /removeAttribute\('srcset'\)/.test(LADDER),
  'the ladder moves src alone; an element choosing between cuts ignores src, so every rung would be a request the browser never makes'
)

// A picture shown again after being hidden needs its retry budget handed back.
check(
  /export function refreshImage/.test(LADDER) && /if \(image\.naturalWidth\) return/.test(LADDER),
  'the ladder cannot be handed back to a picture that is shown again, so a picture that spent its budget once is blank for the rest of the visit'
)

// Kit pictures are unhashed /public files, so they need the ladder too.
const KIT = ['components/kit/SiteShot.jsx', 'components/kit/Logo.jsx'].map(file =>
  readFileSync(path.join(APP, file), 'utf8')
)
check(
  KIT.every(source => /\{\.\.\.retryable\(\)\}/.test(source)),
  'the kit draws its screenshots and wordmark with no ladder, so one dropped request takes a picture off every page that draws it until the reader’s cache lets go'
)

// The inline boot in each prerendered head is outside src, so it is run here with stubs. A SyntaxError means an old
// browser or a broken build; swapping `Function` lets each test choose which.
const boot = bootSource('/assets/index-TEST0000.js')

async function runBoot(
  answers,
  { session = {}, online = true, understands = true, storage = true, frames = true } = {}
) {
  const asked = []
  const shown = []
  let reloads = 0
  // Listeners the boot adds, keyed by event type, so a check can fire them like a reader would.
  const listening = {}
  const onDocument = {}
  const page = {}
  const listen = into => ({
    addEventListener: (type, run) => {
      into[type] = run
    },
    removeEventListener: (type, run) => {
      if (into[type] === run) delete into[type]
    },
  })
  const stub = {
    loader: address => {
      asked.push(address)
      const answer = answers[Math.min(asked.length - 1, answers.length - 1)]
      return answer ? Promise.reject(answer) : Promise.resolve({})
    },
    Function: source => {
      if (!understands) throw new SyntaxError('Unexpected token ?')
      return globalThis.Function(source)
    },
    document: {
      createElement: () => ({ style: {}, textContent: '', setAttribute() {} }),
      body: { appendChild: node => shown.push(node) },
      ...listen(onDocument),
    },
    window: page,
    ...listen(listening),
    // A background tab gets no animation frames until it is shown.
    requestAnimationFrame: frames ? run => run() : () => 0,
    setTimeout: run => run(),
    // Some browsers throw on sessionStorage in an inline module, which takes away the reload.
    sessionStorage: storage
      ? {
          getItem: key => (key in session ? session[key] : null),
          setItem: (key, value) => {
            session[key] = String(value)
          },
          removeItem: key => {
            delete session[key]
          },
        }
      : {
          getItem: () => {
            throw new Error('storage refused')
          },
          setItem: () => {
            throw new Error('storage refused')
          },
          removeItem: () => {
            throw new Error('storage refused')
          },
        },
    location: {
      reload: () => {
        reloads += 1
      },
    },
    navigator: { onLine: online },
  }
  const names = Object.keys(stub)
  new Function(...names, boot.replace(/\bimport\(/g, 'loader('))(...names.map(name => stub[name]))
  // One macrotask lets every microtask finish; the timers are stubs that run at once.
  await wait(0)
  return { asked, reloads, session, shown, listening, onDocument, page }
}

const filed = []
const collect = reason => filed.push(reason)
process.on('unhandledRejection', collect)

const refused = () => new TypeError('Failed to fetch dynamically imported module')
// Syntax an old engine cannot parse. A new address or a reload fails the same way.
const unparsable = () => new SyntaxError('Unexpected token ?')

const straight = await runBoot([null])
check(straight.asked.length === 1, 'a bundle that answers first time is asked for more than once')
check(straight.reloads === 0, 'a bundle that answered reloads the document underneath the reader')

const flaky = await runBoot([refused(), refused(), null])
check(flaky.asked.length === 3, 'a fetch that did not land is given up on rather than asked again')
check(
  new Set(flaky.asked).size === 3,
  'the boot asks again at an address the module map already holds a rejection for, so it sends nothing'
)
check(
  flaky.asked.slice(1).every(address => address.includes('retry=')),
  'the boot asks again without the marker the reporter strips, so every attempt files a fault of its own'
)
check(flaky.reloads === 0, 'a bundle that arrived on a later attempt still reloads the document')

// A second document's retry addresses must differ from the first's, because /assets/ caches refusals for a year.
// Repeated 20 times because the token is random.
const replayed = []
for (let round = 0; round < 20; round += 1) {
  const first = await runBoot([refused(), refused(), null])
  const second = await runBoot([refused(), refused(), null])
  for (const address of first.asked) {
    // Both ladders start at the plain address on purpose.
    if (address.includes('retry=') && second.asked.includes(address)) replayed.push(address)
  }
}
check(
  replayed.length === 0,
  `a second document climbs the boot ladder at addresses the first already spent, and a browser holding those refusals answers every one of them without sending anything: ${[...new Set(replayed)].join(', ')}`
)

const deleted = await runBoot([refused()])
check(
  deleted.reloads === 1,
  'a chunk a deploy has deleted leaves the reader on a document that does nothing when it is pressed'
)
check(
  deleted.asked.length === 3,
  'the reload for a chunk a deploy deleted waits behind an attempt at an address that can never answer'
)
const again = await runBoot([refused()], { session: deleted.session })
check(
  again.reloads === 0,
  'a document that comes back identical is reloaded again, which is a loop rather than a recovery'
)
// With the reload spent, one late attempt is still needed, because outages last 2-3 seconds.
check(
  again.asked.length === 4,
  'once the reload is spent the boot stops asking inside the outage it is waiting out'
)
check(
  again.shown.length === 1 && /did not finish loading/.test(again.shown[0].textContent),
  'a reader whose page never started is left on a finished document that answers nothing they press, and never told why'
)
const offline = await runBoot([refused()], { online: false })
check(
  offline.reloads === 0,
  "a reader the browser knows is offline has a readable page swapped for the browser's network page"
)
check(
  offline.asked.length === 4,
  'a reader who was offline for a moment is never asked again once they are back'
)
// A browser that refuses storage never gets the reload, so it needs the late attempt.
const unstored = await runBoot([refused()], { storage: false })
check(
  unstored.reloads === 0,
  'a boot that cannot record a reload reloads anyway, which is a loop no guard can stop'
)
check(
  unstored.asked.length === 4,
  'a browser that refuses the boot storage loses the reload and the late attempt both, so nothing recovers it'
)

// A press proves the page painted, so it starts the boot in a tab that gets no frames.
const unframed = await runBoot([null], { frames: false })
check(
  unframed.asked.length === 0,
  'the boot asks for the bundle ahead of the first frame, which is the paint it exists to keep clear'
)
unframed.listening.pointerdown?.({})
await wait(0)
check(
  unframed.asked.length === 1,
  'a document that is never given a frame never asks for the bundle, so nothing pressed on it ever answers'
)
check(
  !unframed.listening.pointerdown && !unframed.listening.keydown,
  'the boot keeps listening for a press after it has started, and a second press asks for the bundle again'
)
const framedThenPressed = await runBoot([null])
framedThenPressed.listening.pointerdown?.({})
await wait(0)
check(
  framedThenPressed.asked.length === 1,
  'a press after the frames have started the boot starts it a second time'
)

// The boot keeps the last pressed control so the page can press it again once React is live.
const pressOn = control => ({ target: { closest: () => control } })
const button = { tagName: 'BUTTON' }
const later = { tagName: 'BUTTON' }
const held = await runBoot([null])
held.onDocument.click?.(pressOn(button))
held.onDocument.click?.(pressOn(later))
held.onDocument.click?.(pressOn(null))
check(
  typeof held.page.__earlyPress === 'function',
  'the boot offers the page no way to take the presses it held, so a button pressed before the page was live is lost'
)
check(
  held.page.__earlyPress?.() === later,
  'the control handed over is not the last one the reader pressed before the page could answer'
)
check(
  held.page.__earlyPress?.() === null,
  'a held press is handed over twice, and pressed twice is a toggle left where it started'
)
check(
  !held.onDocument.click,
  'the boot keeps holding presses after React has taken them over, so one press is answered by both'
)
const linked = await runBoot([null])
linked.onDocument.click?.(pressOn({ tagName: 'A' }))
check(
  linked.page.__earlyPress?.() === null,
  'a link is held and pressed again, after it has already taken the reader where it goes'
)

await wait(0)
const before = filed.length

// An engine older than `?.` that sends a modern user-agent string.
const old = await runBoot([unparsable()], { understands: false })
check(
  old.asked.length === 1,
  'a bundle the engine cannot parse is asked for again, which parses no better and costs the reader the download twice over'
)
check(
  old.reloads === 0,
  'a bundle the engine cannot parse reloads the document, and that reload can never be the last one'
)
check(
  old.shown.length === 1,
  'a reader whose browser cannot run any build of this site is left on a document that answers nothing they press, and never told why'
)
check(
  old.shown.length === 1 && /too old/.test(old.shown[0].textContent),
  'the notice for a browser that cannot run the page does not say that is what happened'
)
await wait(0)
check(
  filed.length === before,
  'a browser the site has never supported is filed as a fault against the site, under a fresh fingerprint on every visit because the message is what groups them'
)

// The same error from an engine that understands the syntax is a broken build, and it must be reported.
const broken = await runBoot([unparsable()])
check(
  broken.shown.length === 0,
  'a build that shipped broken syntax tells every reader their browser is out of date'
)

await wait(0)
process.off('unhandledRejection', collect)

check(
  filed.length === 4,
  `a boot that never started was swallowed rather than reported: ${filed.length} of 4 reached the reporter`
)
check(
  filed.every(reason => /could not start/.test(String(reason && reason.message))),
  'a boot that never started is filed as whatever the engine happened to say rather than as the page not starting'
)
check(
  filed.some(reason => /Unexpected token/.test(String(reason && reason.message))),
  'the report drops what the engine said, which is the only account of why the bundle would not run'
)

// The stylesheet loads with `media=print` and an onload that switches it on, so a failed sheet never applies.
// The probe answers synchronously so the loop can drive one attempt at a time.
const settled = value =>
  value && typeof value.then === 'function'
    ? value
    : {
        then(onOk, onNo) {
          try {
            return settled(onOk ? onOk(value) : value)
          } catch (thrown) {
            return settled(onNo ? onNo(thrown) : undefined)
          }
        },
      }

function sheetAttempts({ superseded = false, reloadedAt = null } = {}) {
  const inserted = []
  const timers = []
  const removed = []
  const probed = []
  let reloads = 0
  const head = {
    insertBefore(node) {
      inserted.push(node)
      node.parentNode = head
    },
    removeChild(node) {
      removed.push(node)
    },
  }
  const element = () => ({
    rel: '',
    media: '',
    href: '',
    crossOrigin: '',
    parentNode: head,
    written: {},
    getAttribute(name) {
      return name in this.written ? this.written[name] : null
    },
    setAttribute(name, value) {
      this.written[name] = String(value)
    },
    removeAttribute(name) {
      delete this.written[name]
    },
  })
  // Superseded means the server now names a different entry, the only case that reloads.
  const ENTRY = '/assets/index-TEST0000.js'
  const held = reloadedAt === null ? {} : { 'taylorurl:chunk-reload-at': String(reloadedAt) }
  const stub = {
    document: {
      createElement: element,
      querySelector: selector =>
        /modulepreload/.test(selector) ? { href: `https://www.taylorurl.com${ENTRY}` } : null,
    },
    setTimeout: (run, wait) => timers.push({ run, wait }),
    Number,
    Date,
    fetch: address => {
      probed.push(address)
      return settled({
        ok: true,
        text: () =>
          settled(
            superseded
              ? '<link rel="modulepreload" href="/assets/index-TESTNEW1.js">'
              : `<link rel="modulepreload" href="${ENTRY}">`
          ),
      })
    },
    sessionStorage: {
      getItem: name => (name in held ? held[name] : null),
      setItem: (name, value) => {
        held[name] = String(value)
      },
    },
    location: {
      pathname: '/console/inbox',
      reload: () => {
        reloads += 1
      },
    },
    window: {},
  }
  const names = Object.keys(stub)
  new Function(...names, sheetSource())(...names.map(name => stub[name]))

  const first = element()
  first.rel = 'stylesheet'
  first.media = 'print'
  first.crossOrigin = 'anonymous'
  first.href = 'https://www.taylorurl.com/assets/index-TEST0000.css'

  const asked = []
  // What the recovery throws once its attempts run out.
  let filed = null
  let link = first
  let attempt = 0
  // The sheet never lands, so this runs until the recovery itself gives up.
  for (let guard = 0; guard < 8; guard += 1) {
    stub.window[SHEET_HANDLER](link, attempt)
    const timer = timers.shift()
    if (!timer) break
    try {
      timer.run()
    } catch (thrown) {
      filed = thrown
      break
    }
    const next = inserted[inserted.length - 1]
    if (!next || next === link) break
    asked.push({
      href: next.href,
      media: next.media,
      rel: next.rel,
      crossOrigin: next.crossOrigin,
      onload: next.getAttribute('onload'),
      fetchPriority: next.getAttribute('fetchpriority'),
      wait: timer.wait,
    })
    const said = String(next.getAttribute('onerror') || '').match(
      new RegExp(SHEET_HANDLER + '\\(this,(\\d+)\\)')
    )
    if (!said) break
    link = next
    attempt = Number(said[1])
  }
  return { asked, filed, reloads, removed, probed, held, served: first }
}

const sheet = sheetAttempts()
check(
  sheet.asked.length === 3,
  `a sheet that did not arrive is asked for ${sheet.asked.length} more times rather than 3, so the reader keeps the inlined subset for the life of the page`
)
check(
  sheet.asked.every(ask => ask.href.includes('retry=')),
  'the sheet is asked again at the address that just failed, which is one the browser already has an answer for'
)
check(
  new Set(sheet.asked.map(ask => ask.href)).size === sheet.asked.length,
  'two attempts at the sheet share an address, so the second of them sends nothing'
)
// Nor any address the last document used, because /assets/ caches refusals for a year. Repeated because the token is random.
const resent = []
for (let round = 0; round < 20; round += 1) {
  const here = new Set(sheetAttempts().asked.map(ask => ask.href))
  for (const href of sheetAttempts().asked.map(ask => ask.href))
    if (here.has(href)) resent.push(href)
}
check(
  resent.length === 0,
  `a second document asks for the sheet at addresses the first already spent, so a browser holding those refusals answers the whole recovery without sending anything: ${[...new Set(resent)].join(', ')}`
)
check(
  sheet.asked.every(ask => ask.media === 'print'),
  'a retried sheet is asked for on a media query that matches, so it holds the paint the inlining exists to release'
)
check(
  sheet.asked.every(ask => /media\s*=\s*'all'/.test(ask.onload || '')),
  'a retried sheet that lands is never switched on, so the recovery fetches a file and applies none of it'
)
check(
  sheet.asked.every(ask => ask.rel === 'stylesheet' && ask.crossOrigin === 'anonymous'),
  'a retried sheet drops the attributes the first one carried, so it is fetched as something other than the sheet it replaces'
)
// Retries load at high priority, because print-media links load at the lowest. The served sheet stays deferred on purpose.
check(
  sheet.asked.every(ask => ask.fetchPriority === 'high'),
  'a retried sheet is asked for at the priority the first attempt was declined at, so the recovery is three more requests in the class a client short of time drops first'
)
// Two quick attempts and one late one, because outages last 2-3 seconds.
check(
  sheet.asked.length === 3 && sheet.asked[0].wait === 350 && sheet.asked[1].wait === 700,
  'the quick attempts at the sheet do not back off, so a server under load is asked twice in a moment'
)
check(
  sheet.asked.length === 3 && sheet.asked[2].wait === 5000,
  'every attempt at the sheet is spent inside the first second, so an outage lasting two or three leaves the reader on the inlined subset with the file answering again and nobody asking'
)
// A sheet that is still being served needs retries, not a reload.
check(
  sheet.reloads === 0 && sheet.held['taylorurl:chunk-reload-at'] === undefined,
  'a sheet that did not arrive reloads a document whose build is still the one being served, which recovers nothing and can happen again'
)
// A sheet a deploy deleted reloads, sharing the probe and the reload budget with lazyWithRetry.
const moved = sheetAttempts({ superseded: true })
check(
  moved.reloads === 1,
  'a sheet the served document no longer names is asked for again and never reloaded, so the reader holds none of that route of rules for the life of the page'
)
check(
  moved.filed === null,
  'a sheet a deploy deleted files a fault against an address no build still has, on top of the reload that recovers the reader'
)
check(
  moved.probed.length === 1 && /^\/console\/calls\?build=/.test(moved.probed[0]),
  'the build probe asks at the address that just failed rather than the document, or asks at one the browser already has an answer for'
)
check(
  typeof moved.held['taylorurl:chunk-reload-at'] === 'string',
  'the sheet reloads without writing the guard, so the boundary and lazyWithRetry each get to spend the reload afterReload and the reader gets three documents'
)
// Once the reload is spent, the sheet reports instead.
const afterReload = sheetAttempts({ superseded: true, reloadedAt: Date.now() })
check(
  afterReload.reloads === 0,
  'the reload is taken afterReload with the guard already spent, so a sheet that stays missing is a tab that reloads forever'
)
check(
  afterReload.filed instanceof Error && /stylesheet/i.test(afterReload.filed.message),
  'a sheet still missing after the reload has been spent files nothing, so the reader nothing further is coming for reaches nobody'
)
// The reporter holds a sheet under recovery rather than filing it, so the fault
// has to be filed from here or it is never filed at all.
check(
  sheet.filed instanceof Error && /stylesheet/i.test(sheet.filed.message),
  'a sheet the recovery gave up on files nothing, and the reporter is holding it, so a reader left on the inlined subset reaches nobody'
)
check(
  sheet.filed instanceof Error && !/retry=/.test(sheet.filed.message),
  'the sheet is filed under the attempt address rather than the one the build wrote, so every attempt is its own fault and no recurrence is ever counted'
)
// Rollup's preload helper re-adds a sheet it cannot find, so removing the served sheet would make the route chunk fail.
check(
  !sheet.removed.includes(sheet.served),
  'the sheet the document was served with is taken out of the head, so the bundle appends its own copy of the address that just failed and the chunk that asked for it rejects'
)
check(
  sheet.served.getAttribute('onerror') === null,
  'the served sheet is left holding the handler that already fired, so a second error on it starts the attempts over'
)
check(
  sheet.removed.length === sheet.asked.length - 1,
  'the attempts pile up in the head rather than each replacing the last'
)

// The recovery only works if the built head wires it in.
const BEASTIES_SHEET =
  '<link rel="stylesheet" crossorigin href="/assets/index-TEST0000.css" media="print" onload="this.media=\'all\'">'
const wired = sheetRecovery(
  `<head><style>a{}</style>${BEASTIES_SHEET}<noscript>${'<link rel="stylesheet" crossorigin href="/assets/index-TEST0000.css">'}</noscript></head>`
)
check(
  new RegExp(`onerror="${SHEET_HANDLER}\\(this,0\\)"`).test(wired),
  'the sheet Beasties defers is written without a catch, so the recovery below it is never called'
)
check(
  wired.indexOf(`window.${SHEET_HANDLER}=`) < wired.indexOf(`onerror="${SHEET_HANDLER}`),
  'the handler is declared after the link that names it, so an early failure is a ReferenceError rather than a retry'
)
check(
  (wired.match(/onerror=/g) || []).length === 1,
  'the copy of the sheet inside <noscript> was given a catch too, which no script could ever run'
)

// The reporter's listener runs before onerror, so it must know the handler's name and hold the sheet.
check(
  /function recovering\(/.test(PAGE) && PAGE.includes(`hold('recovering'`),
  'the reporter files a stylesheet on its first failure, before the recovery below it has run, so a sheet that arrived on the retry is filed as one the reader never got'
)
check(
  PAGE.includes(SHEET_HANDLER),
  `the reporter does not name ${SHEET_HANDLER}, so it cannot tell a sheet under recovery from one with nothing behind it`
)

// The build probe runs right after a dropped request, and its own failure is harmless, so the reporter must not file it.
// The `build` token must match in both files.
check(
  /function buildProbe\(/.test(PAGE) && PAGE.includes(`hold('probe'`),
  'the reporter files the build probe as a site fault, so a dropped diagnostic is a second ticket for one failure and it names the page address as the thing that is down'
)
check(
  /searchParams\.set\('build'/.test(laddering.source),
  'the build probe no longer marks its request with a build token, so the reporter cannot tell it from a real request for the page and files it as one'
)

// Rollup adds route stylesheets from script, so an observer stamps them with the handler, skipping links already on the ladder.
function sheetWatching() {
  let callback = null
  let watched = null
  const element = attributes => ({
    tagName: 'LINK',
    written: { ...attributes },
    getAttribute(name) {
      return name in this.written ? this.written[name] : null
    },
    setAttribute(name, value) {
      this.written[name] = String(value)
    },
  })
  const stub = {
    document: { createElement: () => element({}), head: { tag: 'HEAD' } },
    MutationObserver: function (run) {
      callback = run
      this.observe = (node, options) => {
        watched = { node, options }
      }
    },
    setTimeout: () => {},
    Number,
    location: { reload: () => {} },
    window: {},
  }
  const names = Object.keys(stub)
  new Function(...names, sheetSource())(...names.map(name => stub[name]))
  const seen = {
    sheet: element({ rel: 'stylesheet' }),
    listed: element({ rel: 'stylesheet alternate' }),
    module: element({ rel: 'modulepreload' }),
    held: element({ rel: 'stylesheet', onerror: `${SHEET_HANDLER}(this,2)` }),
  }
  if (callback) callback([{ addedNodes: [...Object.values(seen), { nodeType: 3 }] }])
  return { watched, seen }
}

const watching = sheetWatching()
check(
  Boolean(watching.watched) && watching.watched.options.childList === true,
  'a stylesheet the bundle appends after the document is never noticed, so a route chunk that loses its sheet has no retry, no raised priority and no hold on the report'
)
check(
  watching.seen.sheet.getAttribute('onerror') === `${SHEET_HANDLER}(this,0)`,
  'a stylesheet appended by the preload helper is left without the catch the served ones carry, so its first dropped request is filed as a fault and nothing asks again'
)
check(
  watching.seen.listed.getAttribute('onerror') === `${SHEET_HANDLER}(this,0)`,
  'a stylesheet whose rel carries more than one token is skipped, so a real sheet is read as something the page does not depend on'
)
check(
  watching.seen.module.getAttribute('onerror') === null,
  'a modulepreload is put on the sheet ladder, which asks for a chunk as a stylesheet'
)
check(
  watching.seen.held.getAttribute('onerror') === `${SHEET_HANDLER}(this,2)`,
  "a link already on the ladder is stamped again at attempt zero, so the recovery's own replacement restarts the attempts it was the third of"
)

await finish({ hint: 'a chunk that has gone is the deploy working; the page it was on carries on' })

console.log(
  `check-chunk-recovery: ${cases.length} checks hold and ${read} lines across ${swept.length} files ` +
    'ask for every chunk through the retry, hold every warm-up, and fail a piece of chrome ' +
    'without the page, and a sheet that did not arrive is asked for again rather than left ' +
    'as the styling for the rest of the visit'
)
