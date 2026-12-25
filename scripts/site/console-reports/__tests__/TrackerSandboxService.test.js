import { expect as check } from '../../../harness/checks.js'
import { collector } from '../ReporterSandboxService.js'
import { FIRST_PARTY, scriptElement, trackerLoader } from '../TrackerSandboxService.js'
import { TRACKER_SRC } from '../TrackerTagUtility.js'

const refused = trackerLoader()
refused.refused()
check(
  refused.asks().length === 1 && refused.filed.length === 0 && refused.kept.length === 0,
  'the tracker was not asked for a second time after its first ask was refused, so a reader whose ' +
    'proxy or antivirus answers for the host stays unmeasured and files a ticket every visit'
)

const second = refused.asks()[0]
check(
  second.crossOrigin === null && second.src === TRACKER_SRC,
  'the tracker is asked for a second time in the CORS mode that was just refused, so the ask ' +
    'cannot tell a refused mode from a file that has gone and recovers nobody'
)

check(
  second.getAttribute('data-site') === 'taylorurl' &&
    second.getAttribute('data-ignore') === '/console,/login',
  'the second ask drops the attributes the tracker configures itself from, so it loads and then ' +
    'records nothing, and a recovery that measures nobody reads exactly like one that worked'
)

check(
  second.hasAttribute('data-tracker'),
  'the second ask is not marked for the reporter to hold, so its failure is filed from the ' +
    'resource branch and the departure check never gets to see it'
)

const gone = trackerLoader()
gone.refused()
gone.again()
check(
  gone.asks().length === 2 && gone.filed.length === 0 && gone.kept.length === 0,
  'the tracker was given a verdict after two asks at the host that had just refused it twice, so ' +
    'a reader whose browser will not take this file from that host is never offered it from the ' +
    'site they are reading and is never measured'
)

const ownOrigin = gone.asks()[1] || { getAttribute: () => null, hasAttribute: () => false }
check(
  ownOrigin.src === FIRST_PARTY,
  'the third ask is not made at this site\u2019s own origin, so it meets the same host rule the ' +
    'first two met and the recovery cannot work for the reader it is for'
)
check(
  ownOrigin.getAttribute('data-site') === 'taylorurl' &&
    ownOrigin.getAttribute('data-ignore') === '/console,/login' &&
    ownOrigin.hasAttribute('data-tracker'),
  'the first-party ask drops the attributes the tracker configures itself from, so it loads and ' +
    'then measures nothing while the page reads as recovered'
)

const measured = trackerLoader()
measured.refused()
measured.again()
measured.arrives()
check(
  measured.filed.length === 0 && measured.kept.length === 0 && measured.probes().length === 0,
  'the tracker arriving from this site\u2019s own origin still ends in a report or a held ' +
    'failure, so a recovery that worked is filed as a fault'
)

// The probe goes to the first-party address: an opaque answer carries no status, and a script-only
// block lets a plain `fetch` through.
gone.firstParty()
check(
  gone.filed.length === 0 && gone.probes().length === 1,
  'the tracker was filed as a file that had gone before anything had asked whether this site is ' +
    'serving it, so a reader whose browser refuses the script opens a ticket on every visit ' +
    'against a file being served to everybody else'
)
const lastAsk = gone.probes()[0] || {}
check(
  lastAsk.address === FIRST_PARTY && !(lastAsk.options && lastAsk.options.mode === 'no-cors'),
  'the last question is an opaque one, or asked somewhere other than this site\u2019s own copy, ' +
    'so its answer carries no status and cannot separate a browser refusing the script from a ' +
    'file that has stopped being served - which is the report #2063 shipped and this one is'
)

await lastAsk.answers()
check(
  gone.filed.length === 0,
  'this site served the tracker on the plain request and the failure was still filed as a file ' +
    'that had gone, so the reader whose browser refuses the script files a ticket on every visit'
)
check(
  gone.kept.length === 1 && gone.kept[0].kind === 'tag',
  'a tracker the recovery declined to file was dropped rather than held, so a reader losing it ' +
    'cannot be seen from the live console at all'
)

// Must match the reporter's wording: the collector groups by message.
const trackerGone = trackerLoader()
trackerGone.refused()
trackerGone.again()
trackerGone.firstParty()
await trackerGone
  .probes()[0]
  .answers({ ok: false, status: 404, headers: { get: () => 'text/plain' } })
check(
  trackerGone.filed.length === 1 &&
    trackerGone.filed[0].kind === 'resource' &&
    trackerGone.filed[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'this site answered that the tracker is not there and nothing was filed, so the second ask and ' +
    'the two after it have silenced the only report on this address worth having'
)

// The site answers unknown paths with its HTML at 200, so a status alone does not prove the script
// is there.
const notTheScript = trackerLoader()
notTheScript.refused()
notTheScript.again()
notTheScript.firstParty()
await notTheScript
  .probes()[0]
  .answers({ ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' } })
check(
  notTheScript.filed.length === 1 &&
    notTheScript.filed[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'this site answered the first-party address with something that is not the tracker and it was ' +
    'read as the file being there, so a rewrite that had gone would hold every report on it'
)

const refusedOutright = trackerLoader()
refusedOutright.refused()
refusedOutright.again()
refusedOutright.firstParty()
await refusedOutright.probes()[0].refuses()
check(
  refusedOutright.filed.length === 0,
  'a tracker this browser refused on every ask, including a plain one that never got an answer, ' +
    'was filed as a file that had stopped being served, which is the report #2054 shipped a ' +
    'second ask to stop and that no ask at that host can reach'
)
check(
  refusedOutright.kept.length === 1 && refusedOutright.kept[0].kind === 'tag',
  'a tracker the recovery declined to file for want of any answer was dropped rather than held, ' +
    'so a reader losing it cannot be seen from the live console at all'
)

const unasked = trackerLoader({ plain: false })
unasked.refused()
unasked.again()
unasked.firstParty()
check(
  unasked.filed.length === 1 &&
    unasked.filed[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'a browser that cannot make the plain request files nothing when the tracker fails on every ' +
    'ask, so the report is lost on every browser the question cannot be put in'
)

const walkedOut = trackerLoader()
walkedOut.refused()
walkedOut.leaves()
walkedOut.again()
check(
  walkedOut.filed.length === 0,
  'a tracker cancelled by the reader navigating away was filed as a file that had gone, so every ' +
    'visitor who taps through the first moment of the page opens a ticket against a working site'
)
check(
  walkedOut.kept.length === 1 && walkedOut.kept[0].kind === 'tag',
  'a tracker failure the recovery declined to file was dropped rather than held, so it cannot be ' +
    'read off the live console at all'
)
check(
  walkedOut.probes().length === 0,
  'a tracker cancelled by the reader leaving asks the host a further question on the way out, ' +
    'which is a request issued into a document being dismantled to settle a verdict already ' +
    'reached'
)

const backgroundedTag = trackerLoader()
backgroundedTag.refused()
backgroundedTag.hides()
backgroundedTag.shows()
backgroundedTag.again()
check(
  backgroundedTag.filed.length === 0,
  'a tracker killed by the phone suspending a backgrounded tab was filed, so the reporter reads a ' +
    'locked screen as a fault on the site'
)

const cameBack = trackerLoader()
cameBack.refused()
cameBack.leaves()
cameBack.shows()
cameBack.again()
check(
  cameBack.filed.length === 0,
  'a tracker torn down while the reader was away was filed because they were back by the time it ' +
    'failed, so the verdict is read off where the page ended rather than where the request lived'
)

const marked = collector(undefined, undefined, true)
const markedTag = scriptElement({ 'data-tracker': '' })
markedTag.src = TRACKER_SRC
marked.throws({ target: markedTag })
check(
  marked.posted.length === 0 && marked.held().some(entry => entry.kind === 'recovering'),
  'the reporter files a marked tracker ask from its resource branch, so the first refusal is a ' +
    'ticket again however many times the recovery goes on to ask'
)

const unrecovered = collector()
const unrecoveredTag = scriptElement({ 'data-tracker': '' })
unrecoveredTag.src = TRACKER_SRC
unrecovered.throws({ target: unrecoveredTag })
check(
  unrecovered.posted.length === 1 &&
    unrecovered.posted[0].message === 'Failed to load script: ' + TRACKER_SRC,
  'a page carrying the mark but no recovery held the failure anyway, so a block that stopped ' +
    'running takes the only report of it with it and nothing anywhere says so'
)

// The collector groups by message, so these two wordings must match.
check(
  trackerGone.filed[0] &&
    unrecovered.posted[0] &&
    trackerGone.filed[0].message === unrecovered.posted[0].message,
  'the recovery files a lost tracker in different words from the reporter’s own resource branch, ' +
    'so one fault reaches the collector under two names and neither ever counts a recurrence'
)

const ordinary = collector(undefined, undefined, true)
ordinary.throws({ target: scriptElement({}) })
check(
  ordinary.posted.length === 1,
  'an ordinary script failure stopped being filed, so the tracker’s recovery has widened into a ' +
    'mute over every script on the page'
)
