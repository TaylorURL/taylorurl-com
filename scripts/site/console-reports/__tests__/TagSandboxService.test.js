import { expect as check } from '../../../harness/checks.js'
import { tagLoader } from '../TagSandboxService.js'

const wrote = tagLoader()
check(
  wrote.fetched.length === 2 && wrote.written.length === 2,
  'the page no longer fetches two tags from two vendors, so one failure has nothing to be read ' +
    'against and every reader running a blocker files a ticket again'
)

const blocked = tagLoader()
blocked.answer('googletagmanager.com', false)
blocked.again('googletagmanager.com', false)
blocked.answer('connect.facebook.net', false)
check(
  blocked.filed.length === 0,
  'both vendors failed together and a ticket was filed anyway, so every reader running a content ' +
    'blocker is opening one against a site nobody can fix it on'
)

const missing = tagLoader()
missing.answer('connect.facebook.net', true)
missing.answer('googletagmanager.com', false)
missing.again('googletagmanager.com', false)
check(
  missing.filed.length === 1 &&
    missing.filed[0].kind === 'resource' &&
    missing.filed[0].message.includes('googletagmanager.com'),
  'the analytics tag stopped arriving on a connection that was otherwise fine and nothing was ' +
    'filed, so the site has gone silent on its own wiring instead of quieter'
)
// Must match the reporter's wording: the collector groups by message.
check(
  missing.filed[0] &&
    missing.filed[0].message ===
      'Failed to load script: https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%',
  'the loader files a failed tag in words the reporter does not use, so the same fault arrives at ' +
    'the collector under a second name and neither one ever counts a recurrence'
)

const noPixel = tagLoader()
noPixel.answer('googletagmanager.com', true)
noPixel.answer('connect.facebook.net', false)
check(
  noPixel.filed.length === 1 && noPixel.filed[0].message.includes('connect.facebook.net'),
  'the pixel stopped arriving while Google’s tag loaded and nothing was filed, so an audience ' +
    'nobody is reaching reads exactly like an audience nobody clicked'
)

const waiting = tagLoader()
waiting.answer('googletagmanager.com', false)
waiting.again('googletagmanager.com', false)
check(
  waiting.filed.length === 0,
  'a failed tag was filed before the other had answered, so the rule is decided on the half of ' +
    'the evidence that cannot decide it'
)

// Only Google's tag uses CORS mode, so a proxy or blocker stub fails it and not Meta's; the plain
// second ask tells that apart from a missing library.
const substituted = tagLoader()
substituted.answer('googletagmanager.com', false)
substituted.again('googletagmanager.com', true)
substituted.answer('connect.facebook.net', true)
check(
  substituted.filed.length === 0,
  'the analytics tag was refused for its CORS mode, arrived on the plain ask and was filed anyway, ' +
    'so a reader whose proxy or blocker answers for one vendor opens a ticket every time they visit'
)

const asks = substituted.asks('googletagmanager.com')
check(
  asks.length === 2 && asks[0].crossOrigin === 'anonymous' && asks[1].crossOrigin === null,
  'the tag is asked for a second time in the same CORS mode that was just refused, so the ask ' +
    'cannot tell a refused mode from a missing library and recovers nobody'
)

const pixelOnce = tagLoader()
pixelOnce.answer('connect.facebook.net', false)
check(
  pixelOnce.asks('connect.facebook.net').length === 1,
  'the pixel is fetched a second time after it fails, so a tag that was never asked for in CORS ' +
    'mode pays for a retry that can only repeat its own failure'
)

const reallyGone = tagLoader()
reallyGone.answer('connect.facebook.net', true)
reallyGone.answer('googletagmanager.com', false)
reallyGone.again('googletagmanager.com', false)
check(
  reallyGone.filed.length === 1 &&
    reallyGone.filed[0].message ===
      'Failed to load script: https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%',
  'the analytics tag failed on both asks while the pixel arrived and nothing was filed, so the ' +
    'second ask has silenced the one report on this host that was ever worth having'
)

// A script still loading when the page is hidden or left fires `error` like a missing library, so
// those failures are held, not filed.

const walked = tagLoader('?gclid=EAIaIQobChM&gad_source=5')
check(
  walked.fetched.length === 2,
  'an arrival carrying click parameters no longer fetches its tags at once, so the reader who ' +
    'paid for is measured against whatever page they moved to'
)
walked.answer('connect.facebook.net', true)
walked.leaves()
walked.answer('googletagmanager.com', false)
walked.again('googletagmanager.com', false)
check(
  walked.filed.length === 0,
  'a tag cancelled by the reader navigating away was filed as a missing library, so every visitor ' +
    'who taps through before the page settles opens a ticket against a site that was working'
)
check(
  walked.kept.length === 1 && walked.kept[0].kind === 'tag',
  'a tag failure the loader declined to file was dropped rather than held, so it cannot be read ' +
    'off the live console at all'
)

// Backgrounding hides the page and suspends it without firing `pagehide`.
const hidden = tagLoader('?gad_campaignid=24247626934')
hidden.answer('connect.facebook.net', true)
hidden.hides()
hidden.answer('googletagmanager.com', false)
hidden.again('googletagmanager.com', false)
check(
  hidden.filed.length === 0,
  'a tag killed by the phone suspending a backgrounded tab was filed as a missing library, so the ' +
    'reporter reads a locked screen as a fault on the site'
)

const stayed = tagLoader()
stayed.answer('connect.facebook.net', true)
stayed.answer('googletagmanager.com', false)
stayed.again('googletagmanager.com', false)
check(
  stayed.filed.length === 1 &&
    stayed.filed[0].kind === 'resource' &&
    stayed.filed[0].message ===
      'Failed to load script: https://www.googletagmanager.com/gtag/js?id=%SITE_GA_ID%',
  'the analytics tag failed on both asks in front of a reader who never left the page and nothing ' +
    'was filed, so the departure check has silenced the one report on this host worth having'
)

// A request torn down while away fails after the page is visible again, so the verdict reads where
// the page was during the request.
const returned = tagLoader()
returned.answer('connect.facebook.net', true)
returned.leaves()
returned.shows()
returned.answer('googletagmanager.com', false)
returned.again('googletagmanager.com', false)
check(
  returned.filed.length === 0,
  'a tag torn down while the reader was away was filed because they were back by the time it ' +
    'failed, so the verdict is read off where the page ended rather than where the request lived'
)
