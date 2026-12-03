/**
 * PageSpeed takes 60-90 s per strategy, so the console must send one request per strategy or the
 * function runs past its time limit and returns a 502. Run with `npm run check:speed-measure`.
 */

import { cases, expect as check, finish } from '../../../../scripts/harness/checks.js'
import { read } from '../../../../scripts/harness/files.js'

const HOOK = 'src/hooks/console/useSpeedFeed.js'
const REQUESTS = 'src/services/console/ConsoleEndpointService.js'
const ENDPOINT = 'api/site-speed.js'

const hook = read(HOOK)
const requests = read(REQUESTS)
const endpoint = read(ENDPOINT)

// Both readings are still taken. A fix that dropped one would pass every check
// about request shape and quietly leave the desktop column empty forever.
check(
  /const STRATEGIES = \['mobile', 'desktop'\]/.test(hook),
  `${HOOK} no longer names both strategies, so a site is measured on one of the two figures the table shows`
)

const posts = hook.match(/writeEndpoint\(/g) || []
check(
  posts.length === 1 && /method: 'POST'/.test(requests),
  `${HOOK} sends ${posts.length} kinds of measurement request rather than one, so what the endpoint is asked for depends on which one ran`
)

const body = hook.match(/writeEndpoint\(token, SPEED_PATH, \{([^}]*)\}\)/)
check(
  Boolean(body) && /\bstrategy\b/.test(body[1]),
  `${HOOK} posts no strategy, so the endpoint measures both in one call and the run is killed over the wall clock rather than answered`
)
check(
  Boolean(body) && /\bsite_id\b/.test(body[1]),
  `${HOOK} posts no site, which the endpoint refuses before it measures anything`
)

const loop = hook.indexOf('for (const strategy of STRATEGIES)')
check(
  loop > -1 && loop < hook.indexOf('writeEndpoint('),
  `${HOOK} sends its measurement outside the loop over the strategies, so both go in one call again`
)

// The row stays busy across both requests, so the button isn't offered again mid-run.
const busy = hook.indexOf('setMeasuring(siteId)')
check(
  busy > -1 && busy < loop,
  `${HOOK} marks the site busy inside the loop, so the button comes back between the two readings and a second run can be started over the first`
)

// 90 s is the function's cap on one PageSpeed call; a shorter budget here refuses a reading that would arrive.
const timeout = endpoint.match(/TIMEOUT_MS = ([\d_]+)/)
check(
  Boolean(timeout) && Number(timeout[1].replace(/_/g, '')) >= 95_000,
  `${ENDPOINT} gives up before one strategy can finish, so a slow page is reported as an endpoint that went quiet`
)

await finish({
  hint: 'one strategy per request; two in one call is a worker killed over the wall clock',
})

console.log(
  `check-speed-measure: ${cases.length} checks hold - a measurement pressed in the console goes out as ` +
    'one request per strategy, each bounded by a single PageSpeed run, and the row stays busy ' +
    'across both'
)
