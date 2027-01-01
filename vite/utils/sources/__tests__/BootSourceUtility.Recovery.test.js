// Checks what the retry does when a chunk fails, and what each piece that mounts one does after.
// Run by BootSourceUtility.test.js, which counts and reports every check.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect as check } from '../../../../scripts/harness/CheckRunnerService.js'
import { APP, RETRY, ROOT, ROUTES, swept } from '../../../../scripts/harness/AppSourceService.js'
import { pageSource } from '../../../services/plugins/PageScriptPluginService.js'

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

  // The reporter in ErrorReporterService.js must publish these, because its closure hides them.
  const published = pageSource()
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
  const guard = readFileSync(path.join(APP, 'services/loading/ReloadGuardService.js'), 'utf8')
  check(
    /taylorurl:chunk-reload-at/.test(guard),
    'the shared reload guard does not name the key the boundary has always written, so an upgraded document starts its budget over'
  )
  const boundary = readFileSync(path.join(APP, 'components/app-shell/ErrorBoundary.jsx'), 'utf8')
  check(
    /from '@services\/loading\/ReloadGuardService'/.test(boundary) &&
      !/sessionStorage/.test(boundary),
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
