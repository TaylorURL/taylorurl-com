// Checks that every chunk is asked for through the retry and fails without taking its page along.
// Run by BootSourceUtility.test.js, which counts and reports every check.
import { expect as check, fail } from '../../../../scripts/harness/CheckRunnerService.js'
import { RETRY, ROUTES, swept } from '../../../../scripts/harness/AppSourceService.js'

/** How many line rules ran, for the closing count. */
export let read = 0

// The line rules count as three checks, not one per line, so the total stays readable.
function sweep(ok, complaint) {
  read += 1
  if (!ok) fail(complaint)
}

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
