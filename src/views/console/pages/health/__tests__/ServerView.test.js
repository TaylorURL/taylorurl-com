// Run with: npm run check:server-console

import {
  cases,
  check,
  finish,
  report,
  same,
} from '../../../../../../scripts/harness/CheckRunnerService.js'
import { read } from '../../../../../../scripts/harness/FileReadService.js'
import {
  asksForAdmin,
  sectionEntry,
  unregistered,
} from '../../../../../../scripts/console/SectionWiringService.js'

const ENDPOINT = 'api/server-feed.js'
const PAGE = 'src/views/console/pages/health/ServerView.jsx'
const HOOK = 'src/hooks/console/useServerFeed.js'
const SECTIONS = 'src/constants/console/ConsoleSectionConstants.js'
const FRAME = 'src/views/console/parts/ConsoleFrame.jsx'

// Must match the states server_feed.py in the intelligence repository sends.
const STATES = ['operational', 'degraded', 'down']

check('the section is registered everywhere a section is registered', () => {
  report(unregistered({ id: 'server', key: 'ConsoleServer', called: 'Server' }))
})

check('the section is admin-only, and offers no scope, window or traffic strip', () => {
  const body = sectionEntry('server')
  same(/admin: true/.test(body), true, 'admin only')
  same(/scope: false/.test(body), true, 'no site in scope')
  same(/account: true/.test(body), true, 'answers for the account, not a site')
  same(/figures: false/.test(body), true, 'no traffic strip')
})

check('a reader who is not an admin cannot open the section by typing its address', () => {
  // Hiding the menu row alone leaves the address open, drawing the studio's hardware for a client.
  const frame = read(FRAME)
  const faults = []
  const guard = frame.match(/if \([^\n]*section\?\.admin[^\n]*\) \{\n\s*return <Navigate[^\n]*\n/)
  if (!guard) faults.push(`${FRAME} does not turn a non-admin away from an admin section`)
  else {
    if (!/role !== 'admin'/.test(guard[0])) faults.push('the guard does not test the role')
    if (!/replace/.test(guard[0])) faults.push('the guard leaves the refused address in history')
  }
  // The role arrives with the overview read; a guard that fires earlier kicks admins out on refresh.
  if (!/const roleKnown = /.test(frame)) faults.push('the guard does not wait for the role')
  report(faults)
})

check('the endpoint asks for the admin role rather than for a session', () => {
  asksForAdmin(ENDPOINT)
})

check('nothing is read from the server before the caller has been checked', () => {
  // The far end has no accounts and answers any request with the token, so the role check must come first.
  const endpoint = read(ENDPOINT)
  const door = endpoint.indexOf('authorizeAdmin(clients')
  const reads = endpoint.indexOf('await readFeed()')
  same(door > -1 && reads > -1 && door < reads, true, 'the door stands before the read')
})

check("the server's token never leaves this side", () => {
  const faults = []
  const endpoint = read(ENDPOINT)
  // The token goes in one header only: never a response, log or URL, where a relay would log it.
  // Checked line by line: a character window spans statements and gives false hits.
  for (const [index, line] of endpoint.split('\n').entries()) {
    if (!/\bTOKEN\b/.test(line)) continue
    const at = `${ENDPOINT}:${index + 1}`
    if (/\bresponse\b/.test(line) && !/^\s*if \(/.test(line)) {
      faults.push(`${at} puts the token in a response`)
    }
    if (/console\.(error|log|warn)/.test(line)) faults.push(`${at} puts the token in the log`)
    if (/\?|searchParams/.test(line) && !/\|\|/.test(line)) {
      faults.push(`${at} puts the token in the query string, where a relay logs it`)
    }
  }
  const mentions = endpoint.match(/\bTOKEN\b/g) || []
  same(
    mentions.length,
    3,
    'the token is named where it is read, guarded and sent, and nowhere else'
  )
  // A VITE_ variable is bundled into the browser.
  if (/VITE_/.test(endpoint)) faults.push('the endpoint reads a variable the browser also gets')
  report(faults)
})

check('the page draws every state the server can send', () => {
  const page = read(PAGE)
  const faults = []
  for (const state of STATES) {
    const found = page.match(new RegExp(`^\\s*${state}:`, 'gm')) || []
    if (found.length < 2) {
      faults.push(`${state} is a state the server sends and the page has ${found.length} entry for`)
    }
  }
  report(faults)
})

check('a routine the page cannot place is drawn as a problem rather than as fine', () => {
  // The server may add a state before this file changes; falling back to green would hide it.
  const page = read(PAGE)
  same(/STATE\[routine\.state\] \|\| STATE\.degraded/.test(page), true, 'a routine falls back')
  same(/OVERALL\[server\?\.overall\] \|\| OVERALL\.degraded/.test(page), true, 'the machine does')
})

check('the age of the reading is judged, not the success of the request', () => {
  // The serving process can die and leave an old body, so age comes from the server's build time.
  const page = read(PAGE)
  same(/updated_at/.test(page), true, 'the page reads the moment the server built it')
  same(/STALE_AFTER_MS/.test(page), true, 'and holds it against a limit')
  const stale = page.match(/const stale = ([^\n]+)/)
  same(Boolean(stale && /builtAt/.test(stale[1])), true, 'staleness is measured from that moment')
})

check('the machine is looked up here rather than left to the platform to find', () => {
  // The deployed function's resolver answers ENOTFOUND for this public name, so plain fetch
  // fails before sending. `reach` tries the system resolver first, then a public one.
  const endpoint = read(ENDPOINT)
  const faults = []
  if (!/from '\.\.\/lib\/services\/http\/ReachService\.js'/.test(endpoint)) {
    faults.push('the endpoint does not resolve the machine itself')
  }
  if (!/await reach\(/.test(endpoint)) faults.push('the read does not go through that lookup')
  // A bare `fetch` would put the endpoint back on the resolver that cannot see the name.
  if (/await fetch\(/.test(endpoint)) faults.push('a read still goes out on the platform resolver')
  // A socket fault comes back bare, not wrapped, so reading only `cause` would lose its code.
  if (!/error\.code/.test(endpoint)) faults.push('a bare socket fault is logged without its code')
  report(faults)
})

check('a machine that cannot be looked up does not read as a machine that is gone', () => {
  // The zone that hosts the address sometimes refuses to resolve it, cached for 5 minutes, so the
  // last reading is served with its build time and the page shows its age.
  const endpoint = read(ENDPOINT)
  const faults = []

  const kept = endpoint.indexOf('held = body')
  const reads = endpoint.indexOf('await readFeed()')
  if (kept < 0) faults.push('no reading is kept')
  else if (!(reads > -1 && reads < kept)) {
    faults.push('a reading is kept before it has been read, so a failure would be held as one')
  }

  const serves = endpoint.indexOf('response.status(200).json(held)')
  const gives = endpoint.indexOf('.status(502)')
  if (serves < 0) faults.push('a failed read is not answered with the reading this side holds')
  else if (!(gives > -1 && serves < gives)) {
    faults.push('the failure is answered before the held reading is offered')
  }

  // Bounded, or a machine that is really gone would be drawn forever from an old reading.
  if (!/HOLD_MS/.test(endpoint)) faults.push('the reading is held without a limit')
  if (gives < 0) faults.push('there is no failure left for a machine that is really gone')

  report(faults)
})

check('a failed read leaves the last reading standing', () => {
  // Blanking the page on one failed read turns a short home-network blip into "server gone".
  const hook = read(HOOK)
  const faults = []
  if (/setServer\(null\)/.test(hook)) faults.push('a failure clears the reading')
  if (!/setError\(/.test(hook)) faults.push('a failure is not reported at all')
  // A body with no routines is some other page answering (likely a relay error page).
  if (!/Array\.isArray\(payload\.routines\)/.test(hook)) {
    faults.push('a body that is not the feed is taken as the feed')
  }
  report(faults)
})

check('the machine is called the Sunday Server wherever a reader sees it', () => {
  // The hardware model comes from the feed; nothing written on this side calls the machine by it.
  const faults = []
  for (const path of [PAGE, HOOK, ENDPOINT, SECTIONS]) {
    const source = read(path)
    for (const [index, line] of source.split('\n').entries()) {
      if (/\bPi\b|\braspberry\s*pi\b/i.test(line)) {
        faults.push(`${path}:${index + 1} calls the machine a Pi`)
      }
    }
  }
  same(read(PAGE).includes('Sunday Server'), true, 'the page names the machine')
  report(faults)
})

const passed = await finish({ listed: true })
console.log(`\n${passed}/${cases.length} passed`)
