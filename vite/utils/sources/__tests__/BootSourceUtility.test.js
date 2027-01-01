#!/usr/bin/env node
// Checks that a hashed file deleted by a deploy cannot break a page that was already open.
// Run with: npm run check:chunk-recovery
import { cases, finish } from '../../../../scripts/harness/CheckRunnerService.js'
import { swept } from '../../../../scripts/harness/AppSourceService.js'
import { read } from './BootSourceUtility.Callers.test.js'
import './BootSourceUtility.Recovery.test.js'
import './BootSourceUtility.Reports.test.js'
import './BootSourceUtility.Boot.test.js'

// Loaded once the boot checks end: a static import runs while they are still waiting.
await import('./BootSourceUtility.Sheet.test.js')

await finish({ hint: 'a chunk that has gone is the deploy working; the page it was on carries on' })

console.log(
  `chunk-recovery: ${cases.length} checks hold and ${read} lines across ${swept.length} files ` +
    'ask for every chunk through the retry, hold every warm-up, and fail a piece of chrome ' +
    'without the page, and a sheet that did not arrive is asked for again rather than left ' +
    'as the styling for the rest of the visit'
)
