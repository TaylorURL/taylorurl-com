// Runs the stylesheet recovery with stubs, and checks the reporter holds a sheet it is retrying.
// Run by BootSourceUtility.test.js, which counts and reports every check.
import { expect as check } from '../../../../scripts/harness/CheckRunnerService.js'
import { RETRY, swept } from '../../../../scripts/harness/AppSourceService.js'
import { pageSource } from '../../../services/plugins/PageScriptPluginService.js'
import { SHEET_HANDLER, sheetRecovery, sheetSource } from '../SheetSourceUtility.js'

const PAGE = pageSource()
const laddering = swept.find(entry => entry.name === RETRY)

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
  moved.probed.length === 1 && /^\/console\/inbox\?build=/.test(moved.probed[0]),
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
