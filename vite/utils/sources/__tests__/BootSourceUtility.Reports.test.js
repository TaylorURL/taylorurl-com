// Checks that a retried address files as one fault, and that pictures are retried too.
// Run by BootSourceUtility.test.js, which counts and reports every check.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect as check } from '../../../../scripts/harness/checks.js'
import { APP } from '../../../../scripts/harness/app-sources.js'
import { pageSource } from '../../../services/plugins/PageScriptPluginService.js'

// Retry markers change on every attempt, so the reporter strips them before filing, or one missing file becomes many separate faults.
const PAGE = pageSource()

function lift(name) {
  const opens = PAGE.indexOf(`function ${name}(`)
  if (opens === -1) return null
  let depth = 0
  for (let at = PAGE.indexOf('{', opens); at < PAGE.length; at += 1) {
    if (PAGE[at] === '{') depth += 1
    else if (PAGE[at] === '}') {
      depth -= 1
      if (depth === 0) return PAGE.slice(opens, at + 1)
    }
  }
  return null
}

const settling = lift('settled')
check(
  Boolean(settling),
  'the reporter no longer settles an address before filing it, so every retry files a fault of its own'
)

if (settling) {
  const settled = new Function('location', `${settling}; return settled`)({
    origin: 'https://www.taylorurl.com',
    href: 'https://www.taylorurl.com/contact',
  })

  // Every one of these is a real filed message, copied off the ticket it made.
  for (const [said, want] of [
    [
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Pricing-CCU2B7e4.js?retry=4',
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Pricing-CCU2B7e4.js',
    ],
    [
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Aurora-DFW4dklT.js?retry=2',
      'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Aurora-DFW4dklT.js',
    ],
    [
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp?retry=3',
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp',
    ],
    // The first attempt has no marker and must pass through unchanged.
    [
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp',
      'Failed to load img: https://www.taylorurl.com/portfolio/baytowngokarts-com-desktop.webp',
    ],
  ]) {
    check(
      settled(said) === want,
      `a filed report still carries an attempt number: ${settled(said)}`
    )
  }

  // The marker holds a number and a per-browser token. All of it must come off, or each reader files a separate ticket.
  for (const value of ['1.k3n9x', '3.0a7b2c', '2.aaaaaa']) {
    check(
      settled(
        `TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Home-DgqC_Cv8.js?retry=${value}`
      ) ===
        'TypeError: Failed to fetch dynamically imported module: https://www.taylorurl.com/assets/Home-DgqC_Cv8.js',
      `a retry address carrying a per-document token files under an address no other reader will ever report: retry=${value}`
    )
  }

  // The marker is the only thing that comes off. A query the site put there for
  // its own reasons is part of which file failed.
  check(
    settled('Failed to load img: https://www.taylorurl.com/a.webp?w=640&retry=2') ===
      'Failed to load img: https://www.taylorurl.com/a.webp?w=640',
    'settling an address takes the rest of its query with it'
  )

  // Other hosts' `retry` params stay, such as the screenshot service's.
  check(
    settled('No answer from https://image.thum.io/get/width/1280/x?retry=1') ===
      'No answer from https://image.thum.io/get/width/1280/x?retry=1',
    "settling reaches an address that is not this site's"
  )

  check(
    settled('Assertion failed: retry=2 was never sent') ===
      'Assertion failed: retry=2 was never sent',
    'settling rewrites text that is not an address'
  )
}

// The live console shows the raw message so the attempt is visible; only the filed copy is settled.
const reporting = PAGE.slice(PAGE.indexOf('function report('), PAGE.indexOf('function flatten('))
check(
  /hold\(kind, message, stack\)/.test(reporting),
  'the live console is now shown the settled message, so it can no longer say which attempt failed'
)
check(
  /message: settled\(/.test(reporting) && /stack: settled\(/.test(reporting),
  'a report is filed without settling its message and stack, so the attempt number is what it is grouped by'
)

// A `srcset` image needs the ladder to rewrite srcset too, because the browser ignores `src` when srcset has width descriptors.
const LADDER = readFileSync(path.join(APP, 'utils/loading/RetryImageUtility.js'), 'utf8')
check(
  /getAttribute\('srcset'\)/.test(LADDER) && /removeAttribute\('srcset'\)/.test(LADDER),
  'the ladder moves src alone; an element choosing between cuts ignores src, so every rung would be a request the browser never makes'
)

// The screenshots and the wordmark are unhashed /public files, so they need the ladder too.
const PICTURES = ['components/site/ClientShot.jsx', 'components/kit/Logo.jsx'].map(file =>
  readFileSync(path.join(APP, file), 'utf8')
)
check(
  PICTURES.every(source => /\{\.\.\.retryable\(\)\}/.test(source)),
  'the site draws its screenshots and wordmark with no ladder, so one dropped request takes a picture off every page that draws it until the reader’s cache lets go'
)
