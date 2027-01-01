import { expect as check } from '../../../harness/CheckRunnerService.js'
import { collector } from '../ReporterSandboxService.js'

// WebKit reports a request killed by hiding the page as `TypeError: Load failed`, the same as a dead
// endpoint, so the reporter checks whether the page was away during the request.
const DESK = '/api/leads-admin'

const watched = collector()
await watched.asks(DESK).loses()
check(
  watched.posted.length === 1,
  'a request that failed while the reader was looking at the page was not filed, so the ' +
    'reporter has gone quiet on the failures somebody is actually sitting in front of'
)
check(
  /Load failed fetching \/api\/leads-admin/.test((watched.posted[0] || {}).message || ''),
  'a failed request was filed without saying what failed or where, which is the whole content ' +
    'of a network report'
)

// `pageshow` clears the leaving flag before the failure arrives, so the flag alone is not enough.
const cached = collector()
const acrossFreeze = cached.asks(DESK)
cached.frozen()
cached.thawed()
await acrossFreeze.loses()
check(
  cached.posted.length === 0,
  'a request the browser tore down while the page was frozen was filed as an endpoint failing, ' +
    'because the leaving flag was read after `pageshow` had already put it back down'
)
check(
  cached.held().some(entry => entry.kind === 'aborted'),
  'a request cancelled by leaving was dropped rather than held, so a live console can no longer ' +
    'see that it went at all'
)

// Locking a phone or switching apps hides the page without firing `pagehide`.
const backgrounded = collector()
const acrossHide = backgrounded.asks(DESK)
backgrounded.hidden()
backgrounded.shown()
await acrossHide.loses()
check(
  backgrounded.posted.length === 0,
  'a request killed by the phone suspending a hidden tab was filed as a fault, so every reader ' +
    'who locks their screen mid-call opens a ticket against an endpoint that is answering'
)

const away = collector()
away.hidden()
const whileAway = away.asks(DESK)
await whileAway.loses()
check(
  away.posted.length === 0,
  'a request issued while the document was off screen was filed as a fault, so a console left ' +
    'holding a number reports one every time the phone sleeps'
)

// An HTTP error is a real answer, so it still files whatever the page did meanwhile.
const answered = collector()
const acrossTrip = answered.asks(DESK)
answered.frozen()
answered.thawed()
await acrossTrip.answers(500)
check(
  answered.posted.length === 1,
  'a server error was swallowed because the reader had switched tabs while it was being made, ' +
    'so the guard has widened off transport failures and onto the site’s own faults'
)
