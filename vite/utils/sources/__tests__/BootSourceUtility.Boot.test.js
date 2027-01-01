// Runs the inline boot with stubs through each way the bundle can fail.
// Run by BootSourceUtility.test.js, which counts and reports every check.
import { wait } from '../../../../lib/utils/time/WaitUtility.js'
import { expect as check } from '../../../../scripts/harness/CheckRunnerService.js'
import { bootSource } from '../BootSourceUtility.js'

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
