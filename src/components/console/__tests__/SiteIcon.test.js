// Guards two contracts split across files: SiteIcon marks favicon guesses with `data-probe` and
// ErrorReporterService.js holds them instead of filing them; every registered icon host has a PNG.

import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect as check, finish } from '../../../../scripts/harness/CheckRunnerService.js'
import { read } from '../../../../scripts/harness/FileReadService.js'
import { pageSource } from '../../../../vite/services/plugins/PageScriptPluginService.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')

const ICON = 'src/components/console/SiteIcon.jsx'
const COLLECTOR = 'src/services/errors/ErrorReporterService.js'
const REGISTRY = 'src/utils/console/SiteIconUtility.js'
const ICONS = 'public/site-icons'

const component = read(ICON)
check(
  /data-probe=\{/.test(component),
  `${ICON} no longer puts data-probe on the mark, so every guess it makes is filed as a broken image`
)
check(
  /const probing = !captured && !found/.test(component),
  `${ICON} decides what a probe is some other way; a captured or remembered mark must not carry data-probe`
)

const collector = pageSource()
check(
  /hasAttribute\('data-probe'\)/.test(collector),
  `${COLLECTOR} no longer reads data-probe, so the console's favicon guesses are filed as defects on the client's site`
)
check(
  /hold\('probe'/.test(collector),
  `${COLLECTOR} drops a probe instead of holding it; a probe that stops answering has to stay visible in the live console`
)
// Without this, a collector that stopped reporting resource failures entirely would pass.
check(
  /report\(\s*'resource',/.test(collector),
  `${COLLECTOR} no longer reports resource failures at all, which is more than the probe exemption asks for`
)

const registry = read(REGISTRY)
const listed = new Set(
  (registry.match(/const CAPTURED = new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? '')
    .match(/'([a-z0-9.-]+)'/g)
    ?.map(quoted => quoted.slice(1, -1)) ?? []
)
check(
  listed.size > 0,
  `${REGISTRY} lists no captured hosts, so the console draws letters for everything`
)

const committed = new Set(
  readdirSync(join(ROOT, ICONS))
    .filter(name => name.endsWith('.png'))
    .map(name => name.slice(0, -4))
)
for (const host of listed) {
  check(committed.has(host), `${REGISTRY} names ${host} but ${ICONS}/${host}.png is not committed`)
}
for (const host of committed) {
  check(
    listed.has(host),
    `${ICONS}/${host}.png is committed but ${REGISTRY} does not name it, so the console guesses at ${host}'s favicon instead of drawing the mark already here`
  )
}

await finish()
console.log(
  `icon probe: guesses marked and held rather than filed; ${listed.size} captured marks all committed and registered`
)
