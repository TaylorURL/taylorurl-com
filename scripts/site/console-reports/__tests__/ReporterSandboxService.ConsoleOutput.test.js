import { expect as check } from '../../../harness/CheckRunnerService.js'
import { collector } from '../ReporterSandboxService.js'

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
