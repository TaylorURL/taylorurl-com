#!/usr/bin/env node
/**
 * Checks that the page's reporter rules extension and in-app script output as the browser's,
 * not the site's, and that the site's own output still reports. Run: npm run check:console-reports
 */
import { cases, finish } from '../harness/CheckRunnerService.js'

// Imported one after another: static imports would overlap wherever a part awaits.
await import('./console-reports/__tests__/ReporterSandboxService.ConsoleOutput.test.js')
await import('./console-reports/__tests__/ReporterSandboxService.PageFaults.test.js')
await import('./console-reports/__tests__/TagSandboxService.test.js')
await import('./console-reports/__tests__/ReporterSandboxService.AbandonedRequests.test.js')
await import('./console-reports/__tests__/ReporterSandboxService.ErrorDetail.test.js')
await import('./console-reports/__tests__/TrackerTagUtility.test.js')
await import('./console-reports/__tests__/TrackerSandboxService.test.js')

await finish({
  hint: 'a line an extension wrote is the browser talking; only the site answers here',
})

console.log(
  `ConsoleReportCheckService: ${cases.length} checks hold — the console path files with the frames it ` +
    'came from, an error logged with a stack of its own files from that stack, an error raised ' +
    'about another one carries the chain under it, an extension writing to the console is ruled ' +
    'the browser rather than the site, a throw the browser refused to describe is held rather ' +
    'than filed, the traffic tracker is asked for a second time before anything is filed against ' +
    'it and held when the reader walked out, and the output the site writes itself still reports'
)
