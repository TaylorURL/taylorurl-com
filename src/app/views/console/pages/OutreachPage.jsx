import { useCallback, useEffect, useMemo, useState } from 'react'
import { m } from 'framer-motion'
import {
  ArrowLeft,
  Ban,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { fadeInUp } from '@constants/animations'
import { useSession } from '@hooks/useSession'
import { useOutreachFeed } from '@hooks/useOutreachFeed'
import {
  auditScore,
  isSocialOnly,
  opportunityBand,
  OPPORTUNITY_BANDS,
} from '@utils/outreachOpportunity'
import {
  BOUNCE_ROLLS_BACK_OVER,
  BOUNCE_STEPS_UNDER,
  DAILY_CAP_MAX,
  FOLLOW_UP_DAYS,
  FOLLOW_UPS_PER_RUN,
} from '../../../../../lib/outreach/limits.js'
import { RAMP_CEILING } from '../../../../../lib/outreach/ramp.js'
import { ZONE } from '@lib/time/zone.js'
import { segmentOf } from '@lib/outreach/segments.js'
import { WEIGHT_MAX, shareOf } from '@lib/outreach/variants.js'
import {
  Badge,
  ConsoleError,
  ConsolePage,
  ConsoleSplit,
  EmptyRow,
  Panel,
  PanelFoot,
  SectionNotice,
  SidePanel,
  SkeletonBar,
  SkeletonRows,
  StatCard,
  ViewNav,
} from '../ui'
import { BUTTON, CELL, FIELD, MONO_LABEL, QUIET, SELECT, TH } from '../lib/tokens'
import { useView } from '../lib/views'
import { fullCount, percent } from '../../analytics/lib/format'

/**
 * The cold email engine: what it found, what it sent, what came back, and
 * whether it is running at all.
 *
 * This is read rather than worked through, so it is ordered by how far a
 * figure is from needing attention. The strip is the state of the whole
 * pipeline, the pipeline is where the prospects have got to, the mail list is
 * who hears from the studio next and who heard from it last, and the table is
 * where one business is looked up.
 *
 * What the engine is set up with folds into five side panels: the job board,
 * the switches and lists, the variants a message can open with, the form that
 * puts one business in by hand, and the filters that narrow the table. A
 * control set once and read from after that
 * does not earn a column of the page for the whole visit, and the bar that
 * opens them still carries the three readings that decide whether anything is
 * happening at all - whether sourcing is on, whether sending is on, and
 * whether any job needs looking at.
 *
 * The strip is the section's own, and the section is marked in the catalogue
 * as carrying no traffic figures, so the six the console puts above every
 * other section are absent here. Visitors and bounce rate belong to a site
 * being read; this page is about businesses being written to.
 *
 * The pipeline is ten stages against the fullest of them, one line each, in
 * two columns from the width the second one fits. Ten stages is a shape rather
 * than ten figures - where the work has piled up and where it has stopped - so
 * each row is a bar as long as its share and the definitions sit behind a
 * disclosure, which is what keeps the whole distribution inside one screen.
 * Picking a stage narrows the table at the foot of the page to it.
 *
 * Every job carries a control that runs it now. The schedule is weekly at its
 * slowest, which is a long time to wait to find out whether a change to the
 * towns did anything, and a job that only a cron can start is a job whose
 * output the console can report and never cause.
 *
 * The mail list is worked out rather than stored. Nothing writes a queue down:
 * the order is the one the send job computes each time it runs, read here from
 * the same module without being acted on, and the times beside it come from the
 * schedule that spreads the day's cap across the sending window. So the list
 * says what will happen rather than what somebody wrote down that it would.
 *
 * Every state is a shape as well as a number. A stage is a badge rather than a
 * word in a column, a failed run carries the critical colour and a stalled one
 * the warning colour, and a stage a prospect can no longer move out of carries
 * a square mark inside its badge, so a table of ten stages and five jobs is
 * read at a glance rather than word by word.
 *
 * The audit score is the one figure here that reads backwards. It measures how
 * fast a business's site is, and a slow site is the reason there is anything to
 * say to them, so the colour follows the opportunity rather than the site and
 * only the businesses worth acting on carry any: a fast site is not a fault, it
 * is simply not work, and colouring it would leave a page of them competing
 * with the leads for the same attention. No score is shown as a bare number,
 * because a bare number does not say which way it runs.
 *
 * Nothing here is what enforces any of it. The endpoint verifies the session,
 * refuses any account that is not an admin, holds the service role, and
 * validates every field before it reaches the database; this is the surface
 * those rules are worked through.
 */

/**
 * The eleven stages a prospect moves through, in the order it moves through
 * them.
 *
 * The last six are where one stops. `unsubscribed` is the only stage no job
 * may walk a prospect out of, because what put it there was a person asking.
 */
const STAGE = {
  found: { label: 'Found', tone: 'plain', caption: 'sourced, nothing looked up yet' },
  enriched: { label: 'Enriched', tone: 'plain', caption: 'an email address was found' },
  audited: {
    label: 'Audited',
    tone: 'plain',
    caption: 'the website has been scored, or there was none to score',
  },
  queued: {
    label: 'Queued',
    tone: 'accent',
    caption: 'a message is written and the transport has not answered',
  },
  contacted: { label: 'Contacted', tone: 'accent', caption: 'a message went out' },
  replied: { label: 'Replied', tone: 'good', caption: 'they wrote back' },
  unsubscribed: {
    label: 'Unsubscribed',
    tone: 'muted',
    mark: 'final',
    caption: 'they asked for no further contact, and the address is suppressed',
  },
  bounced: { label: 'Bounced', tone: 'warn', caption: 'the address did not accept' },
  unreachable: { label: 'Unreachable', tone: 'warn', caption: 'no address could be found' },
  undeliverable: {
    label: 'Undeliverable',
    tone: 'warn',
    caption: 'the address was checked before sending and cannot receive mail',
  },
  skipped: { label: 'Skipped', tone: 'muted', caption: 'taken out of the pipeline by hand' },
}

const STAGE_ORDER = [
  'found',
  'enriched',
  'audited',
  'queued',
  'contacted',
  'replied',
  'unsubscribed',
  'bounced',
  'unreachable',
  'undeliverable',
  'skipped',
]

/**
 * The three opportunity bands, and the row nothing has been measured on.
 *
 * Only a band worth acting on carries a tone, and the tone runs against the
 * score rather than with it: a slow site is a business with a problem worth a
 * message, so the worst band takes the good one and the middle band the warning
 * one. A fast site is not a fault. It is a business there is no work for, so it
 * carries no tone at all and sits in the column as plain faint text, which is
 * what keeps a screen of them quiet instead of turning the column into a wall
 * of alarms. A prospect nothing has been measured on carries no tone either,
 * and is told apart by having no figure to show.
 *
 * The cut points are the ones the score itself is banded at, which
 * `outreachOpportunity` holds.
 */
const OPPORTUNITY = {
  strong: {
    label: 'Strong',
    tone: 'good',
    caption: 'a slow site, which is the reason there is something to say',
  },
  fair: {
    label: 'Fair',
    tone: 'warn',
    caption: 'a middling site, which leaves something to improve',
  },
  weak: { label: 'Weak', tone: null, caption: 'a fast site, so there is little to offer' },
  none: {
    label: 'Not Scored',
    tone: null,
    caption: 'nothing has been scored for this business yet',
  },
}

/** A business with no site of its own is the strongest lead there is, and unscorable. */
const NO_SITE = {
  reading: 'no site',
  caption: "no site of its own, only a profile on someone else's platform",
}

/**
 * The five readings a business's site can come to, keyed the way
 * lib/outreach/segments.js keys them.
 *
 * The band says how strong a lead is; the segment says what there is to say
 * to it, and it is the word the message a business gets is chosen on. It is
 * shown beside the band rather than in place of it, and carries no colour of
 * its own, because the band beside it already carries the one the row earns
 * and a second badge in the same colour would read as a second verdict.
 */
const SEGMENT = {
  'no-site': {
    label: 'No Site',
    caption: "no site of its own, only a profile on someone else's platform",
  },
  'slow-site': {
    label: 'Slow Site',
    caption: 'a site Google scores under 50 on mobile, which it files as poor',
  },
  'fair-site': {
    label: 'Fair Site',
    caption: 'a site scored 50 to 89, short of the good band that starts at 90',
  },
  'sound-site': {
    label: 'Sound Site',
    caption: 'a site scored 90 or over, with no speed fault to name',
  },
  unmeasured: {
    label: 'Unmeasured',
    caption: 'nothing has been measured yet, or there was no site to measure',
  },
}

/**
 * Where a prospect came from, in the console's words. The sweep files under
 * 'places' and the form under 'console'; a source the console has no word for
 * is shown as the row says it.
 */
const SOURCE = {
  places: 'Google Places',
  console: 'By Hand',
}

/**
 * The three states a variant can be in. Only a live one is ever chosen. A
 * paused one keeps the businesses already holding it and takes no new ones,
 * and a draft is written but not yet sent under.
 */
const VARIANT_STATUS = {
  live: { label: 'Live', tone: 'good' },
  paused: { label: 'Paused', tone: 'muted' },
  draft: { label: 'Draft', tone: 'plain' },
}
const VARIANT_STATUS_ORDER = ['live', 'paused', 'draft']

/** The sentence that says which way the scale runs, wherever a score is shown. */
const SCALE =
  "A score is Google's mobile performance figure for the business's own site, out of 100. " +
  'The lower it runs, the slower the site and the stronger the lead.'

/**
 * How one prospect's audit score reads: which band it falls in, the figure
 * with its scale on it, and the sentence saying what that band means.
 */
function opportunityOf(prospect) {
  const band = OPPORTUNITY[opportunityBand(prospect)]
  if (isSocialOnly(prospect)) return { ...band, ...NO_SITE }
  const score = auditScore(prospect)
  return { ...band, reading: score === null ? null : `${score} / 100` }
}

/**
 * What each verification verdict found, said in full.
 *
 * The row stores a key, the same way it stores a stage, so the wording lives
 * beside every other piece of wording the section shows rather than in the
 * database. A key with no entry here is shown as it was stored, which is worth
 * more than an empty space.
 */
const CHECK_REASON = {
  malformed: 'not a valid email address',
  role_box: 'a mailbox that reaches nobody',
  not_a_person: "a shared inbox, not a person's",
  held_domain: 'a business held off outreach by request',
  disposable: 'a throwaway mail service',
  platform: "a booking platform's own address, not the business's",
  no_domain: 'the domain does not exist',
  no_mx: 'the domain has no mail server',
  dns_unavailable: 'the domain could not be looked up',
}

/** The three verdicts a check gives, and how each reads beside an address. */
const VERDICT = {
  deliverable: { label: 'Verified', tone: 'good' },
  undeliverable: { label: 'Undeliverable', tone: 'warn' },
  unknown: { label: 'Unchecked', tone: 'muted' },
}

/** The six jobs, and what each of them does when it runs. */
const JOB = {
  source: { label: 'Source', caption: 'finds businesses in the towns and trades set below' },
  enrich: { label: 'Enrich', caption: 'looks up an email address for each business found' },
  audit: { label: 'Audit', caption: 'scores the website a business already has' },
  send: { label: 'Send', caption: 'sends the written messages, up to the daily cap' },
  watch: { label: 'Watch', caption: 'reads replies and bounces back onto the prospect' },
  ramp: { label: 'Ramp', caption: 'moves the daily cap on the trailing bounce rate' },
}

// Ramp last, and after Send rather than beside it, because it is the only job
// that acts on the settings rather than on the prospects. The order otherwise
// follows a business through the pipeline.
const JOB_ORDER = ['source', 'enrich', 'audit', 'send', 'watch', 'ramp']

/** How each message reads in the profile's timeline. */
const MESSAGE_STATUS = {
  drafted: { label: 'Drafted', tone: 'plain' },
  sent: { label: 'Sent', tone: 'accent' },
  failed: { label: 'Failed', tone: 'danger' },
  bounced: { label: 'Bounced', tone: 'warn' },
  received: { label: 'Received', tone: 'good' },
}

/**
 * The semantic tones, kept apart from the accent.
 *
 * The accent marks what a reader is meant to look at next, which is a
 * different question from whether a thing is healthy: a run that succeeded is
 * the one row on the page that never needs looking at.
 */
const TONE = {
  plain: 'text-paper-soft',
  muted: 'text-paper-faint',
  accent: 'text-accent',
  good: 'text-[color:var(--good)]',
  warn: 'text-[color:var(--warn)]',
  danger: 'text-[color:var(--danger)]',
}

/**
 * The same six tones as the console's badge carries them.
 *
 * The badge draws four grounds where this page names six states, so the two
 * quiet ones share the plain ground: neither is a condition worth a colour,
 * and what tells them apart is the word.
 */
const BADGE_TONE = {
  plain: 'plain',
  muted: 'plain',
  accent: 'accent',
  good: 'good',
  warn: 'warn',
  danger: 'bad',
}

// The endpoint holds both rules; the figures are here so a control can say
// what it will take before a value it refuses is typed into it. The cap is the
// day's, not one send run's, and the field offers the whole of it.
const CAP_MAX = DAILY_CAP_MAX
const LIST_MAX = 100

// How long a job may go without running before the gap is worth marking. A
// paused job is exempt: sourcing that is off is meant not to be running.
const STALE_MS = 24 * 60 * 60 * 1000

/** A day and a clock time, for a stamp that is read rather than scanned. */
function stamp(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-US', {
    timeZone: ZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** The day alone, for a table column that has no room for the clock. */
function day(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-US', {
    timeZone: ZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/** How long ago, in the coarsest unit that still says something useful. */
function since(value) {
  if (!value) return 'never'
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

// The add form with nothing in it, which is what it opens on and what it goes
// back to once a business has been filed. Every field is a string because
// every field is an input, and the endpoint reads a blank one as a field left
// out rather than as a value.
const BLANK_BUSINESS = {
  name: '',
  town: '',
  trade: '',
  website: '',
  address: '',
  phone: '',
  email: '',
}

/** A saved settings row as the draft the form holds. */
function toDraft(settings) {
  return {
    daily_cap: String(settings.daily_cap ?? 0),
    towns: settings.towns || [],
    trades: settings.trades || [],
    from_name: settings.from_name || '',
    from_address: settings.from_address || '',
  }
}

/**
 * The names one piece of typing adds to a list.
 *
 * A town is typed in one at a time and pasted in by the dozen, so both a
 * newline and a comma end an entry. A name already on the list is dropped
 * whatever case it was typed in, since a second Kaufman is a second search of
 * the same town rather than a second town.
 */
function namesFrom(text, held) {
  const taken = new Set(held.map(name => name.toLowerCase()))
  const added = []
  for (const part of String(text || '').split(/[\n,]/)) {
    const name = part.trim()
    if (!name || taken.has(name.toLowerCase())) continue
    taken.add(name.toLowerCase())
    added.push(name)
  }
  return added
}

/**
 * What a run that finished without doing anything did instead.
 *
 * A job answers with the counts it raised and, where it did nothing, the
 * condition that stopped it. The counts are already on the row; the condition
 * is not anywhere else, and it is the whole reason a run of five jobs can end
 * with an empty table and no fault.
 */
function runNote(answer) {
  if (!answer) return null
  if (answer.skipped) return `Nothing to do: ${answer.skipped}.`
  if (answer.capped) return "The day's cap is spent. Nothing more goes out until midnight Central."
  if (answer.sending === false) {
    return 'Messages were written and held as drafts. Sending is closed.'
  }
  return null
}

/**
 * A state as the console's badge, so a column of them reads as states rather
 * than words.
 *
 * The square mark in front of the word belongs to a state a prospect can no
 * longer move out of. A closed state is not a fault and takes no colour for
 * one, so the mark is what says the row is settled, which leaves the warning
 * colour to mean what it means everywhere else on the page.
 *
 * A badge holds one line and keeps its whole word. Given a column narrower
 * than the word it carries it takes the width it needs and the layout around
 * it gives way, rather than the word losing its last letters.
 */
function Chip({ tone, mark, children }) {
  return (
    <Badge tone={BADGE_TONE[tone] || 'plain'}>
      {mark === 'final' && (
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-[1px] bg-current" />
      )}
      {children}
    </Badge>
  )
}

function StageChip({ stage }) {
  const known = STAGE[stage]
  if (!known) return <Chip tone="muted">{stage}</Chip>
  return (
    <Chip tone={known.tone} mark={known.mark}>
      {known.label}
    </Chip>
  )
}

/** The segment a business reads as, in a word, worked out from its row. */
function SegmentChip({ prospect }) {
  return <Chip tone="plain">{SEGMENT[segmentOf(prospect)].label}</Chip>
}

/**
 * A band and the figure behind it, together.
 *
 * A chip is what marks a business worth an hour, so only the two bands that are
 * carry one. The rest of the column is plain faint text on the same baseline,
 * which leaves the green and the amber the only things in a long table pulling
 * the eye.
 *
 * The figure carries its scale rather than standing alone, so a column of them
 * says what 34 is out of without the reader holding the range in their head.
 * Where there is no figure the slot is left empty, and that emptiness is what
 * separates a prospect nothing was measured on from a fast site: one line ends
 * in a number and the other ends where the word does.
 */
function OpportunityMark({ lead }) {
  const quiet = !lead.tone
  return (
    <span className="flex flex-nowrap items-center gap-2 whitespace-nowrap">
      {quiet ? (
        /* The badge's own box without its ground, so a quiet band sits on the
           same baseline as the two that carry one and the column reads as one
           column. */
        <span className="text-paper-faint inline-flex flex-shrink-0 items-center rounded px-1.5 py-0.5 text-[11px] font-semibold">
          {lead.label}
        </span>
      ) : (
        <Chip tone={lead.tone}>{lead.label}</Chip>
      )}
      {lead.reading && (
        <span
          className={`font-mono text-[12px] tabular-nums ${quiet ? 'text-paper-faint' : 'text-paper-soft'}`}
        >
          {lead.reading}
        </span>
      )}
    </span>
  )
}

/** What one run came to: still going, failed, or finished. */
function runTone(run) {
  if (!run) return 'muted'
  if (run.error) return 'danger'
  if (!run.finished_at) return 'accent'
  return 'good'
}

function runLabel(run) {
  if (!run) return 'Never Run'
  if (run.error) return 'Failed'
  if (!run.finished_at) return 'Running'
  return 'Finished'
}

/**
 * The runs behind the last one, newest on the right.
 *
 * Five squares say whether a job has been failing for a while or failed once,
 * which the last run alone cannot say either way.
 */
function RunHistory({ history }) {
  if (!history.length) {
    return <span className="text-paper-faint text-[12px]">Never run</span>
  }
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[...history].reverse().map(run => (
        <span
          key={run.id}
          title={`${runLabel(run)}, ${since(run.started_at)}`}
          className={`h-2.5 w-2.5 rounded-[1px] ${
            run.error
              ? 'bg-[color:var(--danger-fill)]'
              : run.finished_at
                ? 'bg-[color:var(--good-fill)]'
                : 'bg-[color:var(--accent-fill)]'
          }`}
        />
      ))}
    </span>
  )
}

/** One reading and the word for it, side by side on a line of them. */
function Meta({ label, value, tone }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className={`${MONO_LABEL} text-paper-faint`}>{label}</span>
      <span className={`font-mono text-[12px] tabular-nums ${tone || 'text-paper-soft'}`}>
        {value}
      </span>
    </span>
  )
}

/**
 * One stage as a bar the length of its share, with the count on the end.
 *
 * The bar is measured against the fullest stage rather than against the whole
 * table. A pipeline holds most of its prospects at one or two stages, so the
 * total as the scale draws every other stage as nothing and the shape that
 * matters - which stage is second, and where a handful sit - is lost.
 *
 * The row is the control that narrows the table below to this stage, and
 * picking the stage already showing widens it again, so the same row both
 * takes the filter and takes it off.
 */
function StageRow({ name, count, peak, picked, loading, onPick }) {
  const stage = STAGE[name]
  const empty = !count
  // The ten stages and their order are known before any figure is; only the
  // bar and the count wait on the read. Standing a zero in for a figure that
  // has not arrived says the stage is empty, which is a different thing.
  if (loading) {
    return (
      <li aria-hidden="true">
        <div className="flex min-h-[40px] w-full items-center gap-3 px-5 py-2">
          <span
            className={`${MONO_LABEL} text-paper-faint flex w-[7rem] shrink-0 items-center gap-2`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 bg-current ${stage.mark === 'final' ? 'rounded-[1px]' : 'rounded-full'}`}
            />
            <span className="truncate">{stage.label}</span>
          </span>
          <span className="h-1.5 min-w-0 flex-1 animate-pulse rounded-sm bg-paper-soft/15" />
          <span className="block h-3 w-[3.5rem] shrink-0 animate-pulse rounded-sm bg-paper-soft/15" />
        </div>
      </li>
    )
  }
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(picked ? '' : name)}
        aria-pressed={picked}
        className="flex min-h-[40px] w-full items-center gap-3 px-5 py-2 text-left transition-colors duration-150 hover:bg-[color:var(--console-row-hover)] aria-pressed:bg-[color:var(--paper-hairline)]"
      >
        <span
          className={`${MONO_LABEL} flex w-[7rem] shrink-0 items-center gap-2 ${empty ? 'text-paper-faint' : 'text-ink-paper'}`}
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 bg-current ${stage.mark === 'final' ? 'rounded-[1px]' : 'rounded-full'} ${TONE[stage.tone] || TONE.muted}`}
            aria-hidden="true"
          />
          <span className="truncate">{stage.label}</span>
        </span>
        <span
          aria-hidden="true"
          className="h-1.5 min-w-0 flex-1 rounded-sm bg-[color:var(--paper-hairline)]"
        >
          <span
            className="block h-full rounded-sm bg-accent transition-[width] duration-150 ease-out-soft"
            style={{ width: `${peak ? (count / peak) * 100 : 0}%` }}
          />
        </span>
        <span
          className={`w-[3.5rem] shrink-0 text-right font-mono text-[12px] tabular-nums ${empty ? 'text-paper-faint' : 'text-paper-soft'}`}
        >
          {fullCount(count)}
        </span>
      </button>
    </li>
  )
}

/**
 * One job: what it does, how its last run went, what that run touched, and the
 * control that runs it now.
 *
 * This was a table and is a list, because the six readings a job carries do
 * not line up into columns at the widths this panel actually gets. A row wraps
 * where it must instead, so nothing is cut off and nothing runs past the
 * panel's edge.
 *
 * A run started from here shows as running before the board has been read
 * again, since the answer that would say so is a minute away and the button
 * has already been pressed.
 */
function JobRow({ name, history, watched, running, note, onRun }) {
  const last = history[0] || null
  // A job that is switched off is meant not to be running, so the gap since
  // its last run only counts against it while it is switched on.
  const stale = watched && (!last || Date.now() - new Date(last.started_at).getTime() > STALE_MS)
  return (
    <li className="border-hair-paper grid gap-2.5 border-b px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="flex flex-wrap items-center gap-2.5">
          <span className="text-[13px] font-medium text-ink-paper">{JOB[name].label}</span>
          <Chip tone={running ? 'accent' : runTone(last)}>
            {running ? 'Running' : runLabel(last)}
          </Chip>
        </span>
        <button type="button" disabled={running} onClick={() => onRun(name)} className={QUIET}>
          <Play className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          {running ? 'Running' : 'Run Now'}
        </button>
      </div>

      <p className="text-[13px] leading-relaxed text-paper-soft">{JOB[name].caption}</p>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Meta
          label="Last Run"
          value={since(last?.started_at)}
          tone={stale ? 'text-[color:var(--warn)]' : null}
        />
        <Meta label="Examined" value={last ? fullCount(last.examined) : '—'} />
        <Meta label="Changed" value={last ? fullCount(last.changed) : '—'} />
        <span className="inline-flex items-center gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Recent</span>
          <RunHistory history={history} />
        </span>
      </div>

      {last?.error && (
        <p className="text-[13px] leading-relaxed text-[color:var(--danger)]">{last.error}</p>
      )}
      {/* What the run said about itself, which the row falls back to once the
          answer from a run started here has gone. The stored note is the only
          account of a job that worked and decided to do nothing, and for the
          ramp that is most days. */}
      {(note || last?.note) && (
        <p className="text-[13px] leading-relaxed text-paper-soft">{note || last.note}</p>
      )}
    </li>
  )
}

/**
 * The job list before the runs have landed.
 *
 * It is built from the same box a job row is - the same padding, the same gap,
 * a block for each of the three lines at the height that line ends up - so the
 * panel is the height it will be and nothing below it moves as the feed
 * arrives.
 */
function JobPlaceholder({ rows }) {
  const bar = 'block animate-pulse rounded-sm bg-paper-soft/15'
  return (
    <ul aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <li key={row} className="border-hair-paper grid gap-2.5 border-b px-5 py-4 last:border-b-0">
          <div className="flex items-center justify-between gap-3">
            <span className={`${bar} h-[20px] w-[9rem]`} />
            <span className={`${bar} h-[34px] w-[6rem]`} />
          </div>
          <span className={`${bar} h-[20px] w-full max-w-[22rem]`} />
          <span className={`${bar} h-[18px] w-full max-w-[16rem]`} />
        </li>
      ))}
    </ul>
  )
}

/**
 * A list of short names, edited as the list it is.
 *
 * Towns and trades are sixteen and twenty single words that the sourcing grid
 * multiplies together, so what an operator does to them is add one and take
 * one out. As lines in a box that is a whole-text edit every time, with no
 * count, no way to remove one without selecting exactly the right line, and a
 * trailing space that quietly makes a second Kaufman.
 *
 * Enter and a comma both end an entry, which is what makes a pasted list land
 * as a list, and backspace on an empty field takes back the last one added.
 */
// How many entries a list shows before it offers to stop. Sixteen towns beside
// sixteen trades is thirty-two removable chips in a column two hundred pixels
// wide, which wraps into forty rows and pushes everything under it off the
// screen - and none of it is being read while the table beside it is.
const LIST_PREVIEW = 6

function ListField({ label, note, placeholder, entries, max, onChange }) {
  const [typed, setTyped] = useState('')
  const [expanded, setExpanded] = useState(false)
  const full = entries.length >= max
  const hidden = expanded ? 0 : Math.max(entries.length - LIST_PREVIEW, 0)
  const shown = hidden ? entries.slice(0, LIST_PREVIEW) : entries

  const add = text => {
    const added = namesFrom(text, entries)
    if (added.length) {
      onChange([...entries, ...added].slice(0, max))
      // An entry filed straight out of sight reads as one that was not taken.
      setExpanded(true)
    }
    setTyped('')
  }

  const onKeyDown = event => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      add(typed)
      return
    }
    if (event.key === 'Backspace' && !typed && entries.length) {
      onChange(entries.slice(0, -1))
    }
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className={`${MONO_LABEL} text-paper-faint`}>{label}</span>
        <span className={`${MONO_LABEL} text-paper-faint tabular-nums`}>
          {fullCount(entries.length)} of {fullCount(max)}
        </span>
      </div>

      {entries.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {shown.map(name => (
            <li key={name}>
              <span
                className={`${MONO_LABEL} border-hair-paper inline-flex items-center gap-1.5 rounded-sm border bg-[color:var(--paper-field)] py-1.5 pl-2.5 pr-1.5 text-ink-paper`}
              >
                {name}
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  onClick={() => onChange(entries.filter(entry => entry !== name))}
                  className="text-paper-faint flex h-5 w-5 items-center justify-center rounded-sm transition-colors duration-150 hover:text-[color:var(--danger)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
          {hidden > 0 && (
            <li>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className={`${MONO_LABEL} border-hair-paper inline-flex items-center rounded-sm border border-dashed px-2.5 py-1.5 text-paper-soft transition-colors duration-150 hover:text-accent`}
              >
                {fullCount(hidden)} more
              </button>
            </li>
          )}
          {expanded && entries.length > LIST_PREVIEW && (
            <li>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className={`${MONO_LABEL} border-hair-paper inline-flex items-center rounded-sm border border-dashed px-2.5 py-1.5 text-paper-soft transition-colors duration-150 hover:text-accent`}
              >
                Show Fewer
              </button>
            </li>
          )}
        </ul>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={typed}
          disabled={full}
          onChange={event => setTyped(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => add(typed)}
          placeholder={full ? 'This list is full' : placeholder}
          className={`${FIELD} disabled:cursor-not-allowed disabled:opacity-50`}
        />
        <button
          type="button"
          disabled={full || !typed.trim()}
          aria-label={`Add to ${label}`}
          onClick={() => add(typed)}
          className={`${QUIET} justify-center px-2.5`}
        >
          <Plus className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <span className="text-paper-faint text-[12px] leading-relaxed">{note}</span>
    </div>
  )
}

/** One switch, the state it is in, and the sentence saying what that means. */
function Switch({ name, on, note, busy, loading, onToggle }) {
  // Off is what a switch reads as before its setting has been read back, and
  // it comes with a button offering to resume the thing that is already
  // running and a line stating that nothing is going out. Every part of the
  // row waits, including the button, since the state it would act on is the
  // one that is not known yet.
  if (loading) {
    return (
      <div className="border-hair-paper grid gap-2 border-b px-5 py-4 last:border-b-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <span className={`${MONO_LABEL} text-ink-paper`}>{name}</span>
            <SkeletonBar className="w-8" />
          </span>
          <SkeletonBar className="h-[38px] w-32" />
        </div>
        <SkeletonBar className="w-full max-w-[26rem]" />
      </div>
    )
  }
  return (
    <div className="border-hair-paper grid gap-2 border-b px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2.5">
          <span className={`${MONO_LABEL} text-ink-paper`}>{name}</span>
          <Chip tone={on ? 'good' : 'muted'}>{on ? 'On' : 'Off'}</Chip>
        </span>
        <button type="button" disabled={busy} onClick={onToggle} className={QUIET}>
          {on ? (
            <Pause className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Play className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          )}
          {on ? `Pause ${name}` : `Resume ${name}`}
        </button>
      </div>
      <p className="text-[13px] leading-relaxed text-paper-soft">{note}</p>
    </div>
  )
}

/**
 * What the deliverability check made of an address, under the address itself.
 *
 * Every address is checked before a message is written for it, so a business
 * that was never written to says here why rather than only in a run record. A
 * row checked before the columns existed shows nothing, which is honest: no
 * reading was taken.
 */
function Verdict({ prospect }) {
  const verdict = VERDICT[prospect.email_verdict]
  if (!verdict) return null
  const said = CHECK_REASON[prospect.email_check_reason] || prospect.email_check_reason
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
      <Chip tone={verdict.tone}>{verdict.label}</Chip>
      {said && <span className="text-[12px] text-paper-soft">{said}</span>}
      {prospect.email_checked_at && (
        <span className={`${MONO_LABEL} text-paper-faint`}>{stamp(prospect.email_checked_at)}</span>
      )}
    </span>
  )
}

/** One labelled fact in a profile. */
function Fact({ label, children }) {
  return (
    <div className="grid min-w-0 gap-1">
      <span className={`${MONO_LABEL} text-paper-faint`}>{label}</span>
      <span className="break-words text-[13px] text-ink-paper">{children ?? '—'}</span>
    </div>
  )
}

/**
 * A value with no length of its own - an address, a URL, a subject line - held
 * to one line, with the whole of it on hover.
 *
 * A card of eighteen facts in three columns is read across as much as down, and
 * a value that wraps to three lines pushes the fact under it out of step with
 * the one beside it for the length of the card.
 */
function Capped({ children }) {
  return (
    <span className="block truncate" title={typeof children === 'string' ? children : undefined}>
      {children}
    </span>
  )
}

/**
 * One message, in full.
 *
 * The body is shown whole rather than trimmed, because reading the exact
 * wording before it goes out is what the timeline is for, and a message that
 * has not been sent yet is the one that most needs reading.
 */
function Message({ message, step, letters, onOpenLetter }) {
  const status = MESSAGE_STATUS[message.status]
  const inbound = message.direction === 'inbound'
  return (
    <li className="border-hair-paper grid gap-2.5 border-t px-5 py-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <Chip tone={inbound ? 'good' : 'plain'}>{inbound ? 'Inbound' : 'Outbound'}</Chip>
        {!inbound && step ? (
          <Chip tone={step > 1 ? 'accent' : 'plain'}>{stepLabel(step)}</Chip>
        ) : null}
        {!inbound && message.variant_id ? (
          <LetterLink id={message.variant_id} letters={letters} onOpen={onOpenLetter} />
        ) : null}
        <Chip tone={status ? status.tone : 'muted'}>{status ? status.label : message.status}</Chip>
        {message.intent === 'opt_out' && (
          <Chip tone="muted" mark="final">
            Opt-Out
          </Chip>
        )}
        <span className={`${MONO_LABEL} text-paper-faint`}>
          {stamp(message.sent_at || message.created_at)}
        </span>
      </div>

      <p
        className="truncate text-[13px] font-medium text-ink-paper"
        title={message.subject || undefined}
      >
        {message.subject || 'No subject'}
      </p>

      <p
        className={`${MONO_LABEL} text-paper-faint truncate`}
        title={`${message.from_address || '—'} to ${message.to_address || '—'}`}
      >
        {message.from_address || '—'} to {message.to_address || '—'}
      </p>

      {!inbound && message.status === 'sent' && <Reach row={message} />}

      <pre className="border-hair-paper overflow-x-auto whitespace-pre-wrap break-words rounded-sm border bg-[color:var(--paper-field)] px-3 py-2.5 font-mono text-[12px] leading-relaxed text-paper-soft">
        {message.body_text || 'This message has no body text.'}
      </pre>

      {message.intent === 'opt_out' && (
        <div className="border-hair-paper grid gap-1.5 rounded-sm border px-3 py-2.5">
          <span className={`${MONO_LABEL} text-ink-paper`}>Opt-Out</span>
          <p className="text-[13px] leading-relaxed text-paper-soft">
            This reply was read as a request for no further contact. The business sits at the
            unsubscribed stage and the address is suppressed against every list.
          </p>
          <p className="font-mono text-[12px] leading-relaxed text-ink-paper">
            {message.intent_phrase
              ? `read from \u201c${message.intent_phrase}\u201d`
              : 'the wording it was read from was not recorded'}
          </p>
        </div>
      )}

      {message.error && (
        <p className="text-[13px] leading-relaxed text-[color:var(--danger)]">{message.error}</p>
      )}
    </li>
  )
}

/**
 * A clock time alone, for a schedule read against the hour it is now.
 *
 * The hour it is now is the one in Texas, which is what the window either side
 * of this list is stated in. Read off the reader's own clock instead, a slot
 * inside an 8-to-5 window prints outside it.
 */
function clock(value) {
  if (!value) return null
  return new Date(value).toLocaleTimeString('en-US', {
    timeZone: ZONE,
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** The segments the panel lists, strongest lead first. */
const SEGMENT_ORDER = ['no-site', 'slow-site', 'fair-site', 'sound-site']

/** A step of the chain, in words: the first letter, or which follow-up and the day it goes. */
const stepLabel = step =>
  (step ?? 1) === 1 ? 'First Letter' : `Follow-Up ${step - 1}, Day ${(step - 1) * FOLLOW_UP_DAYS}`

/** The step a message was written at: the row's own, or read off the letter it names. */
const stepOfMessage = (message, letters) =>
  message.step ?? letters.find(entry => entry.id === message.variant_id)?.step ?? null

/** The most a share slider goes to. A ratio between a few letters needs no more. */
const SHARE_STEPS = 10

/**
 * The tones the letters of one segment are drawn in, on the split bar and
 * beside their names, in the order the registry lists them. The holdout takes
 * the ink, not the accent: it is the part of the segment nothing is sent to.
 */
const LETTER_TONES = [
  'bg-[color:var(--accent-fill)]',
  'bg-[color:var(--accent-fill)] opacity-60',
  'bg-[color:var(--accent-fill)] opacity-30',
]
const HOLDOUT_TONE = 'bg-[color:var(--paper-ink-faint)] opacity-40'

/** The registry with one entry's weight replaced, for a share read mid-drag. */
const weighing = (entries, id, weight) =>
  entries.map(entry => (entry.id === id ? { ...entry, weight } : entry))

/** A share as the panel prints it. */
const printShare = share => (share === null ? '0%' : percent(share, 0))

/**
 * One switch: on or off, and nothing else to read.
 *
 * A letter is either being sent to new businesses or it is not, and a control
 * with a third state to pick from was a question nobody needed answered. A
 * draft, which the registry allows, reads as off and is turned on the same
 * way a paused letter is.
 */
function Toggle({ on, label, busy, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={on ? 'Sending' : 'Off'}
      disabled={busy}
      onClick={() => onChange(!on)}
      className="console-toggle"
    />
  )
}

/**
 * The share a letter takes of its segment, set by dragging and read as a
 * percentage while it moves.
 *
 * The weight underneath is what is stored, but a weight is a number with no
 * scale, so what the slider prints is the share the weight comes to against
 * the letters beside it, worked out from the registry as the thumb moves. The
 * save waits half a second after the last movement, so a drag is one write.
 */
function ShareSlider({ entries, variant, label, busy, disabled, onSet }) {
  const [weight, setWeight] = useState(variant.weight)
  useEffect(() => {
    setWeight(variant.weight)
  }, [variant.weight])

  useEffect(() => {
    if (weight === variant.weight) return undefined
    const timer = setTimeout(() => onSet({ weight }), 500)
    return () => clearTimeout(timer)
  }, [weight, variant.weight, onSet])

  const share = disabled ? null : shareOf(weighing(entries, variant.id, weight), variant.id)

  return (
    <label className="flex items-center gap-2.5">
      <span className={`${MONO_LABEL} text-paper-faint w-14 flex-shrink-0`}>{label}</span>
      <input
        type="range"
        min="0"
        max={Math.max(SHARE_STEPS, variant.weight)}
        step="1"
        value={weight}
        disabled={busy || disabled}
        aria-label={`${label} for ${variant.name}`}
        onChange={event => setWeight(Number(event.target.value))}
        className="console-slider min-w-0 flex-1"
      />
      <span
        className={`w-10 flex-shrink-0 text-right text-[12px] tabular-nums ${disabled ? 'text-paper-faint' : 'text-ink-paper'}`}
      >
        {busy ? 'Saving' : disabled ? 'Off' : printShare(share)}
      </span>
    </label>
  )
}

/**
 * One letter in the list: its name, which puts it on the stage, what it says
 * in a sentence, whether it is being sent, and the share of its segment it
 * takes. Everything else about the letter is on the stage, where there is
 * room to read it.
 */
function LetterRow({ variant, entries, tone, selected, saving, onOpen, onSet }) {
  const on = variant.status === 'live'
  return (
    <li
      className={`grid gap-2 px-5 py-3 ${selected ? 'bg-[color:var(--paper-field)]' : ''}`}
      aria-current={selected ? 'true' : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpen(variant.id)}
          className="min-w-0 flex-1 cursor-pointer text-left transition-colors duration-150 ease-out-soft hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]"
        >
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-2 w-2 flex-shrink-0 rounded-[1px] ${tone}`} />
            <span className="truncate text-[13px] font-medium text-ink-paper">{variant.name}</span>
          </span>
          <span className="text-paper-faint block text-[11px] leading-relaxed">
            {variant.about}
            {variant.condition ? ` Only where ${variant.condition}.` : ''}
          </span>
        </button>
        <Toggle
          on={on}
          label={`Send ${variant.name}`}
          busy={saving}
          onChange={next => onSet({ status: next ? 'live' : 'paused' })}
        />
      </div>
      <ShareSlider
        entries={entries}
        variant={variant}
        label="Share"
        busy={saving}
        disabled={!on}
        onSet={onSet}
      />
    </li>
  )
}

/**
 * One segment's holdout: the share of its new businesses given no letter.
 * The share is the only thing to set, and there is no letter to put on the
 * stage.
 */
function HoldRow({ variant, entries, saving, onSet }) {
  return (
    <li className="grid gap-1 px-5 py-3">
      <ShareSlider
        entries={entries}
        variant={variant}
        label="Hold back"
        busy={saving}
        disabled={false}
        onSet={onSet}
      />
      <span className="text-paper-faint pl-[4.125rem] text-[11px] leading-relaxed">
        {variant.about}
      </span>
    </li>
  )
}

/**
 * How one segment's new businesses split between its letters and its holdout,
 * as one bar. The bar is the answer the sliders under it are setting, drawn
 * in the tones the rows carry, so a reader sees the mix before touching it.
 */
function SplitBar({ letters, holdout, entries }) {
  const parts = [
    ...letters.map((entry, at) => ({
      id: entry.id,
      name: entry.name,
      tone: LETTER_TONES[at % LETTER_TONES.length],
      share: shareOf(entries, entry.id),
    })),
    holdout
      ? {
          id: holdout.id,
          name: 'Held back',
          tone: HOLDOUT_TONE,
          share: shareOf(entries, holdout.id),
        }
      : null,
  ].filter(part => part && part.share)
  return (
    <div
      role="img"
      aria-label={
        parts.length
          ? parts.map(part => `${part.name} ${printShare(part.share)}`).join(', ')
          : 'Nothing is being sent'
      }
      className="flex h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--paper-hairline)]"
    >
      {parts.map(part => (
        <span
          key={part.id}
          className={`h-full ${part.tone}`}
          style={{ width: `${part.share}%` }}
          title={`${part.name} ${printShare(part.share)}`}
        />
      ))}
    </div>
  )
}

/** What the stage says about the business a letter was rendered for. */
function renderedFor(preview) {
  const business = preview?.prospect
  if (!business) return ''
  const place = business.town ? `, ${business.town}` : ''
  const standing = business.queued
    ? 'next in the queue for this letter'
    : 'on file in this segment, with none waiting'
  return `Rendered for ${business.name}${place}, ${standing}.`
}

/**
 * The letter chosen in the panel, drawn as it would arrive.
 *
 * Both halves of the message, the one action a letter has, and what the
 * panel does not have room to say: the business it was rendered for and the
 * condition it is sent under. It is drawn twice: on the stage beside the
 * panel where the screen is wide enough to hold both, and inside the panel
 * where it is not. The stylesheet decides which one shows.
 */
function LetterSheet({
  variant,
  preview,
  rendering,
  part,
  onPart,
  onProof,
  proofing,
  proofed,
  results,
  onResults,
}) {
  const segment = variant ? SEGMENT[variant.segment] : null
  const state = variant ? VARIANT_STATUS[variant.status] : null
  const ready = Boolean(preview && !preview.error && !rendering)
  // What this letter has brought back so far, on the sheet rather than a
  // table away, so a letter is read beside what it does.
  const record = results
    ? `Sent ${fullCount(results.sent)}, opened ${fullCount(results.opened)}, replied ${fullCount(results.replied)}, ${fullCount(results.enquired)} inquiries.`
    : ''

  return (
    <>
      <header className="border-hair-paper grid flex-shrink-0 gap-2 border-b px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold tracking-tight text-ink-paper">
              {variant?.name ?? 'Letter'}
            </span>
            {segment ? <Chip tone="plain">{segment.label}</Chip> : null}
            {variant ? <Chip tone="plain">{stepLabel(variant.step)}</Chip> : null}
            {state ? <Chip tone={state.tone}>{state.label}</Chip> : null}
          </span>
          <span className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPart('html')}
              className={part === 'html' ? BUTTON : QUIET}
            >
              Laid Out
            </button>
            <button
              type="button"
              onClick={() => onPart('text')}
              className={part === 'text' ? BUTTON : QUIET}
            >
              Plain Text
            </button>
            {onResults ? (
              <button type="button" onClick={onResults} className={QUIET}>
                Results
              </button>
            ) : null}
            <button
              type="button"
              disabled={proofing || !ready}
              onClick={() => onProof(variant.id)}
              className={BUTTON}
            >
              {proofing ? 'Sending' : 'Send Me a Proof'}
            </button>
          </span>
        </div>
        <div className="grid gap-0.5">
          <span className="truncate text-[12px] font-medium text-ink-paper">
            {rendering ? 'Rendering' : (preview?.error ?? preview?.subject ?? '')}
          </span>
          <span className="text-paper-faint text-[11px] leading-relaxed">
            {ready ? renderedFor(preview) : ''}
            {variant?.condition ? ` Sent only where ${variant.condition}.` : ''}
            {record ? ` ${record}` : ''}
            {proofed ? ` A proof went to ${proofed.to}.` : ''}
          </span>
        </div>
      </header>
      <div className="min-h-0 flex-1 bg-[color:var(--paper-field)]">
        {!ready ? (
          <div className="grid gap-3 px-5 py-4">
            <SkeletonBar className="w-full max-w-[26rem]" />
            <SkeletonBar className="w-full max-w-[22rem]" />
          </div>
        ) : part === 'html' ? (
          <iframe
            title="The letter as it would arrive"
            sandbox=""
            srcDoc={preview.html}
            className="h-full w-full bg-white"
          />
        ) : (
          <pre className="h-full overflow-auto whitespace-pre-wrap p-5 font-mono text-[12px] leading-relaxed text-ink-paper">
            {preview.text}
          </pre>
        )}
      </div>
    </>
  )
}

/**
 * The halves of the mail list: what has not gone yet, what has, what came
 * back undelivered, and what went out under each variant.
 */
const MAIL_TABS = [
  { key: 'next', label: 'Next Out' },
  { key: 'past', label: 'Sent' },
  { key: 'bounces', label: 'Bounces' },
  { key: 'variants', label: 'Variants' },
]

/**
 * The trailing hard-bounce rate the daily cap may rise under.
 *
 * At or above it the sending domain is taking damage that the newsletter and
 * the client mail share, so the figure is drawn as a warning rather than as one
 * more percentage on the row. It is the ramp's own threshold rather than a
 * second copy of it: a console warning that disagreed with the figure the cap
 * actually moves on would be worse than no warning.
 */
const BOUNCE_LIMIT = BOUNCE_STEPS_UNDER

/** How wide each half's columns need the table to be before it scrolls. */
const WIDTH = {
  next: 'min-w-[1080px]',
  past: 'min-w-[1080px]',
  bounces: 'min-w-[420px]',
  variants: 'min-w-[960px]',
}

/** Columns each half draws, which is what a skeleton has to match. */
const COLUMNS = { next: 6, past: 7, bounces: 4, variants: 10 }

/** One day of sending, against what came back undelivered. */
function BounceRow({ row }) {
  const over = row.rate !== null && row.rate >= BOUNCE_LIMIT
  return (
    <tr className="border-hair-paper border-t align-top">
      <td className={`${CELL} whitespace-nowrap text-paper-soft`}>{row.date}</td>
      <td className={CELL}>{fullCount(row.sent)}</td>
      <td className={CELL}>
        {row.bounced ? <Chip tone="warn">{fullCount(row.bounced)}</Chip> : '—'}
      </td>
      <td className={`${CELL} ${over ? 'text-[color:var(--warn)]' : 'text-paper-soft'}`}>
        {row.rate === null ? '—' : percent(row.rate)}
      </td>
    </tr>
  )
}

/**
 * What the jobs as a group need looking at for, or nothing.
 *
 * A board of five states is read as one: whether anything is running, whether
 * anything failed, whether anything has quietly stopped. A set of jobs that all
 * ran and all finished is the one state that needs no mark at all, so it takes
 * none and the button stays plain.
 */
function jobsState({ runs, running, sourcing, sending }) {
  if (running.length) return { tone: 'accent', label: 'Running' }
  const failed = JOB_ORDER.filter(name => (runs[name] || [])[0]?.error)
  if (failed.length) return { tone: 'danger', label: `${fullCount(failed.length)} Failed` }
  const stalled = JOB_ORDER.filter(name => {
    const watched = name === 'source' ? sourcing : name === 'send' ? sending : true
    if (!watched) return false
    const last = (runs[name] || [])[0]
    return !last || Date.now() - new Date(last.started_at).getTime() > STALE_MS
  })
  if (stalled.length) return { tone: 'warn', label: `${fullCount(stalled.length)} Stalled` }
  return null
}

/**
 * One filter that is on, and the control that takes it off.
 *
 * The filters live behind a button, so what is currently narrowing the table
 * has to say so out here. A filter a reader cannot see is a table that is
 * missing rows for no reason they can name.
 */
function FilterChip({ label, name, onClear }) {
  return (
    <span
      className={`${MONO_LABEL} border-hair-paper inline-flex items-center gap-1.5 rounded-sm border bg-[color:var(--paper-field)] py-1.5 pl-2.5 pr-1.5 text-ink-paper`}
    >
      <span className="text-paper-faint">{label}</span>
      {name}
      <button
        type="button"
        aria-label={`Clear ${label}`}
        onClick={onClear}
        className="text-paper-faint flex h-5 w-5 items-center justify-center rounded-sm transition-colors duration-150 hover:text-[color:var(--danger)]"
      >
        <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      </button>
    </span>
  )
}

/** The letters switched on for one kind at one step, which is what a draw is made among. */
const lettersAt = (letters, segment, step) =>
  letters.filter(
    entry =>
      !entry.holdout &&
      entry.segment === segment &&
      (entry.step ?? 1) === step &&
      entry.status === 'live'
  )

/**
 * A letter's name as the way to it, on the stage in the Letters view. An id
 * the registry no longer knows is shown as the id, since the messages sent
 * under it are still messages that went out.
 */
function LetterLink({ id, letters, onOpen }) {
  const letter = letters.find(entry => entry.id === id)
  if (!letter) return <span className="text-paper-faint font-mono text-[12px]">{id}</span>
  return (
    <button
      type="button"
      onClick={() => onOpen(letter.id)}
      className="text-left font-medium text-ink-paper transition-colors duration-150 hover:text-accent"
    >
      {letter.name}
    </button>
  )
}

/** The kind a business reads as, with the figure that put it there. */
function KindCell({ segment, score }) {
  const kind = SEGMENT[segment] ?? SEGMENT.unmeasured
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Chip tone="plain">{kind.label}</Chip>
      {typeof score === 'number' ? (
        <span className="font-mono text-[12px] tabular-nums text-paper-soft">{score} / 100</span>
      ) : null}
    </span>
  )
}

/**
 * A business about to be written to: when, its place in the line, the kind
 * it reads as, the letter it gets and where the letter goes.
 *
 * The day's cap is spread across the sending window rather than sent in one
 * burst, so every place in the queue has a time attached to it. A time already
 * past is one the next run catches up on, which is a different thing from a
 * time that has not come yet, and the two are told apart by the mark rather
 * than by the reader comparing a clock.
 *
 * Which letter goes is settled at different moments. A draft names the letter
 * it was written under; a business with none is drawn one from the letters
 * switched on for its kind and step when it goes, so the row names those
 * instead. A draft written before the letters existed names none and is
 * written again under one when it goes. A follow-up is owed a step rather
 * than a letter, and threads under the first letter the row names beneath.
 */
function NextRow({ row, place, letters, onOpenProspect, onOpenLetter }) {
  const due = row.due_at ? new Date(row.due_at).getTime() : null
  const now = Date.now()
  const step = row.step ?? 1
  const following = step > 1
  const drawn = lettersAt(letters, row.segment, step)
  return (
    <tr className="border-hair-paper border-t align-top">
      <td className={`${CELL} whitespace-nowrap`}>
        {due === null ? (
          <span className="text-paper-faint text-[13px]">after today</span>
        ) : due <= now ? (
          <Chip tone="accent">Due Now</Chip>
        ) : (
          <span className="font-mono text-[13px] tabular-nums text-paper-soft">
            {clock(row.due_at)}
          </span>
        )}
      </td>
      <td className={`${CELL} text-paper-faint font-mono text-[12px] tabular-nums`}>
        {place === null ? '—' : fullCount(place + 1)}
      </td>
      <td className={CELL}>
        <button
          type="button"
          onClick={() => onOpenProspect(row.prospect_id)}
          title={row.name || 'Unnamed business'}
          className="block max-w-[16rem] truncate text-left font-medium text-ink-paper transition-colors duration-150 hover:text-accent"
        >
          {row.name || 'Unnamed business'}
        </button>
        <span className={`${MONO_LABEL} text-paper-faint`}>
          {[row.town, row.trade].filter(Boolean).join(' · ') || '—'}
        </span>
      </td>
      <td className={CELL}>
        <KindCell segment={row.segment} score={row.audit_score} />
      </td>
      <td className={CELL}>
        <span className="flex flex-wrap items-center gap-2">
          <Chip tone={following ? 'accent' : 'plain'}>{stepLabel(step)}</Chip>
          {row.variant_id ? (
            <LetterLink id={row.variant_id} letters={letters} onOpen={onOpenLetter} />
          ) : row.ends ? (
            <span className="text-paper-faint text-[13px]">the chain ends here</span>
          ) : drawn.length ? (
            <span className="flex flex-wrap items-center gap-x-1.5 text-[13px]">
              <span className="text-paper-faint">drawn from</span>
              {drawn.map((entry, at) => (
                <span key={entry.id}>
                  <LetterLink id={entry.id} letters={letters} onOpen={onOpenLetter} />
                  {at + 1 < drawn.length ? ',' : ''}
                </span>
              ))}
            </span>
          ) : (
            <span className="text-paper-faint text-[13px]">
              no letter is switched on for this kind
            </span>
          )}
        </span>
        {row.subject ? (
          <span className="mt-1.5 flex flex-wrap items-center gap-2">
            <span
              className="text-paper-faint block max-w-[24rem] truncate text-[12px]"
              title={row.subject}
            >
              {row.subject}
            </span>
            {row.variant_id ? (
              <Chip tone="plain">Drafted</Chip>
            ) : (
              <span className="text-paper-faint text-[12px]">
                an old draft, written again under a letter when it goes
              </span>
            )}
          </span>
        ) : following && row.first_subject ? (
          <span
            className="text-paper-faint mt-1.5 block max-w-[24rem] truncate text-[12px]"
            title={row.first_subject}
          >
            under {row.first_subject}
          </span>
        ) : null}
      </td>
      <td className={CELL}>
        <span className="block max-w-[18rem] truncate text-paper-soft" title={row.to_address}>
          {row.to_address}
        </span>
      </td>
    </tr>
  )
}

/**
 * Whether a message was read and whether a link in it was followed.
 *
 * An open is a lower bound and a noisy one: a mail client that fetches images
 * before a person sees the message counts as one, and a reader with images off
 * never counts at all. A click is firmer. An inquiry is the only one of the
 * three that is the outcome itself rather than a sign of it, so it leads and
 * carries the mark, the click holds the tone behind it, and the open sits last
 * as plain text. None is shown as a dash where there is nothing, because an
 * empty slot beside a message that did land is the reading - nothing came
 * back.
 */
function Reach({ row }) {
  const opens = row.open_count || 0
  const clicks = row.click_count || 0
  const inquiries = row.enquiry_count || 0
  if (!row.opened_at && !row.clicked_at && !row.enquired_at) {
    return <span className="text-paper-faint text-[13px]">not yet</span>
  }
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      {row.enquired_at && (
        <Chip tone="accent" mark="final">
          {inquiries > 1 ? `Inquired ${fullCount(inquiries)}x` : 'Inquired'}
        </Chip>
      )}
      {row.clicked_at && (
        <Chip tone="good">{clicks > 1 ? `Clicked ${fullCount(clicks)}x` : 'Clicked'}</Chip>
      )}
      {row.opened_at && (
        <span className={`${MONO_LABEL} text-paper-soft`} title={`first ${stamp(row.opened_at)}`}>
          {opens > 1 ? `Opened ${fullCount(opens)}x` : 'Opened'}
        </span>
      )}
    </span>
  )
}

/** A message that has already left, which letter it was, and what became of it. */
function PastRow({ row, letters, onOpenProspect, onOpenLetter }) {
  const status = MESSAGE_STATUS[row.status]
  const step = row.step ?? stepOfMessage(row, letters) ?? 1
  return (
    <tr className="border-hair-paper border-t align-top">
      <td className={`${CELL} whitespace-nowrap text-paper-soft`}>
        {stamp(row.sent_at || row.created_at)}
      </td>
      <td className={CELL}>
        <button
          type="button"
          onClick={() => onOpenProspect(row.prospect_id)}
          title={row.name || 'Unnamed business'}
          className="block max-w-[16rem] truncate text-left font-medium text-ink-paper transition-colors duration-150 hover:text-accent"
        >
          {row.name || 'Unnamed business'}
        </button>
        <span className={`${MONO_LABEL} text-paper-faint`}>{row.town || '—'}</span>
      </td>
      <td className={CELL}>
        <span className="block max-w-[18rem] truncate text-paper-soft" title={row.to_address || ''}>
          {row.to_address || '—'}
        </span>
      </td>
      <td className={CELL}>
        <span className="block max-w-[24rem] truncate text-paper-soft" title={row.subject || ''}>
          {row.subject || 'No subject'}
        </span>
        {row.error && (
          <span className="block text-[12px] leading-relaxed text-[color:var(--danger)]">
            {row.error}
          </span>
        )}
      </td>
      <td className={CELL}>
        <span className="flex flex-wrap items-center gap-2">
          <Chip tone={step > 1 ? 'accent' : 'plain'}>{stepLabel(step)}</Chip>
          {row.variant_id ? (
            <LetterLink id={row.variant_id} letters={letters} onOpen={onOpenLetter} />
          ) : (
            <span className="text-paper-faint text-[13px]">before the letters</span>
          )}
        </span>
      </td>
      <td className={CELL}>
        <Chip tone={status ? status.tone : 'muted'}>{status ? status.label : row.status}</Chip>
      </td>
      <td className={CELL}>{row.status === 'sent' ? <Reach row={row} /> : null}</td>
    </tr>
  )
}

/**
 * What went out under one variant and what came back, as the counts stand.
 *
 * A row with no name is one the registry no longer knows, shown under its id,
 * and a row with no id at all is the messages sent before any variant was
 * recorded. Both keep their counts, because a message that went out is a
 * message that went out whatever the code calls it now.
 */
function ResultRow({ row, onOpenLetter }) {
  const segment = SEGMENT[row.segment]
  const state = VARIANT_STATUS[row.status]
  return (
    <tr className="border-hair-paper border-t align-top">
      <td className={CELL}>
        {row.name && row.id && !row.holdout ? (
          <button
            type="button"
            onClick={() => onOpenLetter(row.id)}
            className="block text-left font-medium text-ink-paper transition-colors duration-150 hover:text-accent"
          >
            {row.name}
          </button>
        ) : (
          <span className="block font-medium text-ink-paper">
            {row.name || row.id || 'No Letter'}
          </span>
        )}
        {row.name && (
          <span className={`${MONO_LABEL} text-paper-faint font-mono`}>
            {row.id}
            {row.step > 1 ? `, follow-up ${row.step - 1}` : ''}
          </span>
        )}
      </td>
      <td className={CELL}>{segment ? <Chip tone="plain">{segment.label}</Chip> : '—'}</td>
      <td className={CELL}>
        {state ? (
          <Chip tone={state.tone}>{state.label}</Chip>
        ) : row.status ? (
          <Chip tone="muted">{row.status}</Chip>
        ) : (
          '—'
        )}
      </td>
      <td className={`${CELL} text-paper-soft`}>{row.weight ?? '—'}</td>
      <td className={CELL}>
        {row.assigned === null || row.assigned === undefined ? '—' : fullCount(row.assigned)}
      </td>
      <td className={CELL}>{fullCount(row.sent)}</td>
      <Outcome count={row.opened} rate={row.open_rate} />
      <Outcome count={row.clicked} rate={row.click_rate} />
      <Outcome count={row.replied} rate={row.reply_rate} />
      <Outcome count={row.enquired} rate={row.enquiry_rate} />
    </tr>
  )
}

/** One thing that came back: the count, with its rate against what was sent beneath. */
function Outcome({ count, rate }) {
  return (
    <td className={CELL}>
      {count === null || count === undefined ? '—' : fullCount(count)}
      {rate === null || rate === undefined ? null : (
        <span className="text-paper-faint block text-[11px]">{percent(rate)}</span>
      )}
    </td>
  )
}

/**
 * Who hears from the studio next, and who heard from it last.
 *
 * Nothing stores a queue. The order is the one the send job works out each
 * time it runs, read here without being acted on, and the times come from the
 * schedule that spreads the day's cap across the sending window. So this is
 * what will happen rather than a list of what has been written down. The
 * follow-ups owed now sit under the first letters, since that is the order a
 * run sends them in.
 *
 * The four halves are one table under a switch rather than four tables,
 * because they answer the same question at different moments. Every business
 * named is the way to its profile and every letter named is the way to the
 * letter itself, so a row here is the place the rest of the section is
 * reached from.
 */
function MailPanel({ mail, error, loading, half, onHalf, letters, onOpenProspect, onOpenLetter }) {
  const next = mail?.next || []
  const follow = mail?.follow_ups || []
  const past = mail?.past || []
  const bounces = mail?.bounces
  const days = bounces?.days || []
  const sending = mail?.sending
  const results = mail?.results || []
  const showing =
    half === 'next'
      ? [...next, ...follow]
      : half === 'past'
        ? past
        : half === 'variants'
          ? results
          : days

  const total =
    half === 'next'
      ? `${fullCount(mail?.next_total)} in the queue${
          typeof mail?.follow_ups_due === 'number'
            ? `, ${fullCount(mail.follow_ups_due)} follow-ups due`
            : ''
        }`
      : half === 'past'
        ? `${fullCount(past.length)} shown`
        : half === 'variants'
          ? `${fullCount(results.length)} letters`
          : `${fullCount(bounces?.window_days)} days`

  return (
    <Panel title="Mail" aside={total} loading={loading}>
      <div className="border-hair-paper flex flex-wrap items-center gap-3 border-b px-5 py-3">
        <div className="console-segmented" role="group" aria-label="Mail">
          {MAIL_TABS.map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onHalf(tab.key)}
              aria-pressed={half === tab.key}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {!loading && sending && (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Meta
              label="Today"
              value={`${fullCount(mail.sent_today)} / ${fullCount(mail.cap)}`}
              tone={mail.cap && mail.sent_today >= mail.cap ? 'text-[color:var(--warn)]' : null}
            />
            {typeof mail.follow_ups_today === 'number' ? (
              <Meta label="Follow-Ups" value={fullCount(mail.follow_ups_today)} />
            ) : null}
            {bounces?.rate !== null && bounces?.rate !== undefined ? (
              <Meta
                label="Bounced"
                value={percent(bounces.rate)}
                tone={bounces.rate >= BOUNCE_LIMIT ? 'text-[color:var(--warn)]' : null}
              />
            ) : null}
            {mail.reach?.sent ? (
              <>
                <Meta
                  label="Opened"
                  value={percent(mail.reach.open_rate)}
                  tone={mail.reach.opened ? 'text-[color:var(--good)]' : null}
                />
                <Meta
                  label="Clicked"
                  value={percent(mail.reach.click_rate)}
                  tone={mail.reach.clicked ? 'text-[color:var(--good)]' : null}
                />
                <Meta
                  label="Inquired"
                  value={percent(mail.reach.enquiry_rate)}
                  tone={mail.reach.enquired ? 'text-[color:var(--good)]' : null}
                />
              </>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <span className={`${MONO_LABEL} text-paper-faint`}>Sending</span>
              <Chip tone={sending.enabled && sending.armed && sending.open ? 'good' : 'muted'}>
                {sending.enabled && sending.armed && sending.open ? 'Open' : 'Closed'}
              </Chip>
            </span>
          </span>
        )}
      </div>

      {error ? (
        <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{error}</p>
      ) : (
        <div className="overflow-x-auto">
          <table
            className={`w-full border-collapse text-[13px] ${WIDTH[half]}`}
            aria-busy={loading}
          >
            <thead>
              <tr>
                {half === 'variants' ? (
                  <>
                    <th scope="col" className={TH}>
                      Letter
                    </th>
                    <th scope="col" className={TH}>
                      Kind
                    </th>
                    <th scope="col" className={TH}>
                      Status
                    </th>
                    <th scope="col" className={TH}>
                      Weight
                    </th>
                    <th scope="col" className={TH}>
                      Given
                    </th>
                    <th scope="col" className={TH}>
                      Sent
                    </th>
                    <th scope="col" className={TH}>
                      Opened
                    </th>
                    <th scope="col" className={TH}>
                      Clicked
                    </th>
                    <th scope="col" className={TH}>
                      Replied
                    </th>
                    <th scope="col" className={TH}>
                      Inquiries
                    </th>
                  </>
                ) : half === 'bounces' ? (
                  <>
                    <th scope="col" className={TH}>
                      Day
                    </th>
                    <th scope="col" className={TH}>
                      Sent
                    </th>
                    <th scope="col" className={TH}>
                      Bounced
                    </th>
                    <th scope="col" className={TH}>
                      Rate
                    </th>
                  </>
                ) : half === 'next' ? (
                  <>
                    <th scope="col" className={TH}>
                      Due
                    </th>
                    <th scope="col" className={TH}>
                      Place
                    </th>
                    <th scope="col" className={TH}>
                      Business
                    </th>
                    <th scope="col" className={TH}>
                      Kind
                    </th>
                    <th scope="col" className={TH}>
                      Letter
                    </th>
                    <th scope="col" className={TH}>
                      To
                    </th>
                  </>
                ) : (
                  <>
                    <th scope="col" className={TH}>
                      Sent
                    </th>
                    <th scope="col" className={TH}>
                      Business
                    </th>
                    <th scope="col" className={TH}>
                      To
                    </th>
                    <th scope="col" className={TH}>
                      Message
                    </th>
                    <th scope="col" className={TH}>
                      Letter
                    </th>
                    <th scope="col" className={TH}>
                      State
                    </th>
                    <th scope="col" className={TH}>
                      Reach
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows cols={COLUMNS[half]} rows={4} />
              ) : showing.length ? (
                half === 'variants' ? (
                  results.map(row => (
                    <ResultRow key={row.id ?? 'none'} row={row} onOpenLetter={onOpenLetter} />
                  ))
                ) : half === 'bounces' ? (
                  days.map(row => <BounceRow key={row.date} row={row} />)
                ) : half === 'next' ? (
                  <>
                    {next.map((row, place) => (
                      <NextRow
                        key={row.prospect_id}
                        row={row}
                        place={place}
                        letters={letters}
                        onOpenProspect={onOpenProspect}
                        onOpenLetter={onOpenLetter}
                      />
                    ))}
                    {follow.length ? (
                      <tr className="border-hair-paper border-t">
                        <td
                          colSpan={COLUMNS.next}
                          className={`${MONO_LABEL} text-paper-faint bg-[color:var(--paper-field)] px-5 py-2`}
                        >
                          Follow-ups owed now, longest waiting first. Up to{' '}
                          {fullCount(FOLLOW_UPS_PER_RUN)} go on each run after its first letters,
                          outside the daily cap.
                        </td>
                      </tr>
                    ) : null}
                    {follow.map(row => (
                      <NextRow
                        key={`follow:${row.prospect_id}`}
                        row={row}
                        place={null}
                        letters={letters}
                        onOpenProspect={onOpenProspect}
                        onOpenLetter={onOpenLetter}
                      />
                    ))}
                  </>
                ) : (
                  past.map(row => (
                    <PastRow
                      key={row.id}
                      row={row}
                      letters={letters}
                      onOpenProspect={onOpenProspect}
                      onOpenLetter={onOpenLetter}
                    />
                  ))
                )
              ) : half === 'variants' ? (
                <EmptyRow cols={COLUMNS.variants}>
                  No letter is registered, so nothing can be counted against one.
                </EmptyRow>
              ) : half === 'next' ? (
                <EmptyRow cols={COLUMNS.next}>
                  Nothing is queued. A business joins the queue once it has an address on file and
                  its site has been scored, which the Enrich and Audit jobs do.
                </EmptyRow>
              ) : half === 'past' ? (
                <EmptyRow cols={COLUMNS.past}>
                  Nothing has been sent yet. Every message that leaves appears here with the address
                  it went to.
                </EmptyRow>
              ) : (
                <EmptyRow cols={COLUMNS.bounces}>
                  Nothing has been sent yet, so there is no bounce rate to read.
                </EmptyRow>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && half === 'bounces' && bounces?.sent ? (
        <PanelFoot>
          <p className="leading-relaxed">
            {fullCount(bounces.bounced)} of {fullCount(bounces.sent)} messages sent in the last{' '}
            {fullCount(bounces.window_days)} days were refused permanently by the receiving server.
            A bounce is counted against the day its message went out rather than the day the notice
            came back. The daily cap rises only while this stays under {BOUNCE_LIMIT}%, because a
            hard bounce is charged against the sending domain, which the newsletter and the client
            mail leave from as well.
          </p>
        </PanelFoot>
      ) : null}

      {!loading && half === 'variants' ? (
        <PanelFoot>
          <p className="leading-relaxed">
            Each row is what went out under one letter and what came back, as the counts stand, with
            each rate against what was sent. A reply is matched by the mailbox on the address it
            came from and an inquiry on the tag the message's link carried, so both count against
            the letter that prompted them; an open is counted when a mail client fetches the
            message's own picture, which runs low and is worth less than the three beside it. No row
            is named the better one: under the daily cap the volume that would settle a difference
            between two of them is months away, and a verdict here would invite a decision the
            numbers cannot carry. A business keeps the first letter it was given, so a row only ever
            grows. A holdout's row counts the businesses held out of its kind, which heard nothing:
            the floor the rows above it are read against.
          </p>
        </PanelFoot>
      ) : null}

      {!loading && (half === 'next' || half === 'past') && mail?.reach?.sent ? (
        <PanelFoot>
          <p className="leading-relaxed">
            {fullCount(mail.reach.opened)} of {fullCount(mail.reach.sent)} messages have been
            opened, {fullCount(mail.reach.clicked)} have had a link followed, and{' '}
            {fullCount(mail.reach.enquired)} produced an inquiry. An open is counted when a mail
            client fetches the message's own picture, which some fetch before anybody reads them and
            others never fetch at all, so it runs low and is worth less than the two beside it. An
            inquiry is matched on the tag the message's link carries, so one written from another
            device, or after the link was retyped by hand, is not counted against the message that
            prompted it.
          </p>
        </PanelFoot>
      ) : null}

      <PanelFoot>
        <p className="leading-relaxed">
          {/* Every branch below turns on a queue that has not been read yet, so
              the sentence stating that sending is on and spreading its cap is
              the one that falls out by default. */}
          {loading ? (
            <SkeletonBar className="w-full max-w-[38rem]" />
          ) : sending && !sending.enabled ? (
            'Sending is off, so these messages are written and held rather than delivered.'
          ) : sending && !sending.armed ? (
            'Sending is off on the deployment, so these messages are written and held rather than delivered.'
          ) : sending && !sending.reaches ? (
            /* The reason is the window's and it is empty while the window is
               open, which is the case in the last few minutes before closing:
               open, but with the day's final run already behind it. */
            `Nothing more goes out today${sending.reason ? `: ${sending.reason}` : ', the last run of the window has been'}. These are the order they are heard from in tomorrow.`
          ) : sending && !sending.open ? (
            `Nothing is going out right now: ${sending.reason}.`
          ) : (
            "The day's cap is spread across the sending window rather than sent at once, so each business has its own time. A time already past goes on the next run, and the follow-ups owed go after its first letters."
          )}
        </p>
      </PanelFoot>
    </Panel>
  )
}

/**
 * The section's views, first one the front. Each is one question: how the
 * pipeline stands, who is written to next and last, one business at a time,
 * the letters themselves, the jobs behind it all, and what it is set up with.
 */
const VIEWS = [
  { key: 'overview', label: 'Overview' },
  { key: 'mail', label: 'Mail' },
  { key: 'prospects', label: 'Prospects' },
  { key: 'letters', label: 'Letters' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'settings', label: 'Settings' },
]

/**
 * The day's sending as four facts, on the front of the section.
 *
 * The queue answers in full in the Mail view; this is what a reader who opened
 * the section to see whether anything is going out reads without leaving the
 * front: the cap and where it stands, the follow-ups sent and owed, and who
 * hears next.
 */
function TodayPanel({ mail, loading, error, onOpenMail }) {
  const sending = mail?.sending
  const head = mail?.next?.[0] ?? null
  const due = head?.due_at ? new Date(head.due_at).getTime() : null
  return (
    <Panel
      title="Today's Mail"
      aside={loading ? undefined : sending?.open ? 'the window is open' : sending?.reason}
      loading={loading}
    >
      {error ? (
        <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{error}</p>
      ) : (
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <Fact label="First Letters">
            {loading ? (
              <SkeletonBar className="my-1 w-16" />
            ) : (
              `${fullCount(mail.sent_today)} of ${fullCount(mail.cap)} today`
            )}
          </Fact>
          <Fact label="Follow-Ups Sent">
            {loading ? (
              <SkeletonBar className="my-1 w-16" />
            ) : typeof mail.follow_ups_today === 'number' ? (
              `${fullCount(mail.follow_ups_today)} today`
            ) : (
              'the chain is not running yet'
            )}
          </Fact>
          <Fact label="Follow-Ups Owed">
            {loading ? (
              <SkeletonBar className="my-1 w-16" />
            ) : typeof mail.follow_ups_due === 'number' ? (
              `${fullCount(mail.follow_ups_due)} due now`
            ) : (
              'the chain is not running yet'
            )}
          </Fact>
          <Fact label="Next Out">
            {loading ? (
              <SkeletonBar className="my-1 w-24" />
            ) : head ? (
              <>
                <Capped>{head.name || 'Unnamed business'}</Capped>
                <span className="text-paper-faint block text-[12px]">
                  {due === null
                    ? 'after today'
                    : due <= Date.now()
                      ? 'due now'
                      : `due ${clock(head.due_at)}`}
                </span>
              </>
            ) : (
              'nothing queued'
            )}
          </Fact>
        </div>
      )}
      <PanelFoot>
        <span>
          {loading ? (
            <SkeletonBar className="w-64" />
          ) : (
            `${fullCount(mail?.next_total)} businesses in the queue, sent up to ${fullCount(mail?.cap)} a day between 8:00am and 5:00pm Central, Monday to Saturday.`
          )}
        </span>
        <button type="button" onClick={() => onOpenMail('next')} className={QUIET}>
          Open the Queue
          <ChevronRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </PanelFoot>
    </Panel>
  )
}

export default function OutreachPage() {
  const { session } = useSession()
  const token = session?.access_token ?? null

  // Which view is open, which business, which letter and which half of the
  // mail list, all held in the address so a link lands on them.
  const [view, go, params] = useView(VIEWS)
  const openId = params.get('open')
  const tabParam = params.get('tab')
  const half = MAIL_TABS.some(tab => tab.key === tabParam) ? tabParam : 'next'
  const letterParam = params.get('letter')

  const [stage, setStage] = useState('')
  const [town, setTown] = useState('')
  const [trade, setTrade] = useState('')
  const [band, setBand] = useState('')
  const [chosenSort, setChosenSort] = useState(null)
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  // Which side panel is open: the filters that narrow the table, or the form
  // that puts a business in by hand.
  const [panel, setPanel] = useState(null)
  // One letter rendered as it would be sent, held here rather than in the
  // feed: the board does not move when a letter is looked at.
  const [preview, setPreview] = useState(null)
  const [previewing, setPreviewing] = useState(null)
  // The last proof sent from here, so the sheet it was sent for can say so.
  const [proofed, setProofed] = useState(null)
  // The letter on the stage.
  const [selected, setSelected] = useState(null)
  const [part, setPart] = useState('html')

  // A read per keystroke would spend a request on every prefix of a name.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 250)
    return () => clearTimeout(timer)
  }, [typed])

  // The audited stage is the businesses whose sites have been scored and not
  // yet written to, which is a list read best lead first. Every other stage is
  // read newest first, until the order is picked by hand.
  const sort = chosenSort ?? (stage === 'audited' ? 'opportunity' : 'newest')

  // A new filter selects a different set of rows, so page four of the last
  // one is not a page of this one. A new order selects the same rows in a
  // different sequence, which page four of the last one is no part of either.
  useEffect(() => setPage(0), [stage, town, trade, band, sort, search])

  const filters = useMemo(
    () => ({ stage, town, trade, band, sort, search, page }),
    [stage, town, trade, band, sort, search, page]
  )
  const {
    data,
    retained,
    error,
    loading,
    profile,
    profileError,
    profileLoading,
    mail,
    mailError,
    mailLoading,
    acting,
    running,
    act,
    run,
    preview: readPreview,
  } = useOutreachFeed({ token, enabled: Boolean(token), filters, openId })

  const [edited, setEdited] = useState(null)
  const [reason, setReason] = useState('')
  // The business being added by hand. It is held whole rather than a field at
  // a time so closing the panel over a half-typed name does not lose it.
  const [business, setBusiness] = useState(BLANK_BUSINESS)
  // What the last run started from here answered with, per job, for the runs
  // that finish without doing anything and without failing.
  const [notes, setNotes] = useState({})

  const settings = data?.settings || null
  // The form reads from the saved row until it is typed in, and from the
  // typing after that. Deriving it rather than copying it into state on a
  // read is what keeps a re-read behind a half-typed list from overwriting
  // it, and what puts the fields on screen in the same frame as the switches
  // above them.
  const draft = edited ?? (settings ? toDraft(settings) : null)

  const prospects = data?.prospects || []
  const counts = data?.counts || {}
  const runs = data?.runs || {}
  // Held between renders, since the Letters view opens the first letter off
  // this list and a fresh array each render would open it again and again.
  const variants = useMemo(() => data?.variants || [], [data])
  const total = data?.total || 0
  const matching = data?.matching || 0
  const size = data?.size || prospects.length || 1
  // The filter's own lists and the pager describe the question rather than
  // answer it, so they stand on the last read while the next one runs.
  // Otherwise picking a town empties the town list, and pressing Next unmounts
  // the control that was pressed.
  const towns = retained?.towns || []
  const trades = retained?.trades || []
  const paged = retained?.matching || 0
  const pageSize = retained?.size || size
  const pages = Math.max(1, Math.ceil(paged / pageSize))
  const filtering = Boolean(stage || town || trade || band || search)
  const peak = Math.max(1, ...STAGE_ORDER.map(name => counts[name] || 0))
  // The stage counts, the strong-lead figure and the two filter lists are
  // taken over the whole table unless it is long enough to have been read to a
  // ceiling. Saying so is what keeps a breakdown over part of the table from
  // reading as one over all of it.
  const sampled = Boolean(data && data.summarised < total)

  const cap = settings?.daily_cap ?? 0
  const today = data?.contacted_today ?? 0
  const sending = Boolean(settings?.sending_enabled)
  const sourcing = Boolean(settings?.sourcing_enabled)
  // The ramp reads as on before the settings land, which is what it is by
  // default. A halt is the state worth saying out loud, and it is said in the
  // switch's own line rather than as a mark somewhere else.
  const ramping = settings?.ramp_enabled !== false
  const halted = settings?.ramp_halted_reason || null

  const jobs = jobsState({ runs, running, sourcing, sending })

  // What is narrowing the table, said out here rather than left behind the
  // button that sets it.
  const narrowing = [
    stage && { key: 'stage', label: 'Stage', name: STAGE[stage].label, clear: () => setStage('') },
    town && { key: 'town', label: 'Town', name: town, clear: () => setTown('') },
    trade && { key: 'trade', label: 'Trade', name: trade, clear: () => setTrade('') },
    band && {
      key: 'band',
      label: 'Opportunity',
      name: OPPORTUNITY[band].label,
      clear: () => setBand(''),
    },
  ].filter(Boolean)

  const clearFilters = () => {
    setStage('')
    setTown('')
    setTrade('')
    setBand('')
  }

  const toggle = (key, next) => act({ action: 'settings', [key]: next }, key)
  const setLetter = useCallback(
    (id, change) => act({ action: 'variant', id, ...change }, `variant:${id}`),
    [act]
  )
  // Held between renders, since a slider's save waits on its handler and a
  // fresh closure each render would restart that wait while a drag settles.
  const setters = useMemo(
    () =>
      Object.fromEntries(variants.map(entry => [entry.id, change => setLetter(entry.id, change)])),
    [variants, setLetter]
  )
  const previewVariant = useCallback(
    async id => {
      setSelected(id)
      setPreviewing(id)
      setPreview(null)
      setProofed(null)
      const shown = await readPreview(id)
      setPreview({ ...shown, variant: shown?.variant ?? id })
      setPreviewing(null)
    },
    [readPreview]
  )
  const proofVariant = async id => {
    const answer = await act({ action: 'proof', id }, `proof:${id}`)
    if (answer?.ok) setProofed({ id, to: answer.to, name: answer.prospect?.name ?? null })
  }

  // The ways between the views. A business named anywhere opens on its own
  // profile, a letter named anywhere opens on the stage, and a stage picked
  // from the pipeline narrows the table, so each is one move that sets the
  // view and what it opens on together.
  const openProspect = id => {
    go('prospects', { open: id })
    setReason('')
  }
  const closeProspect = () => go('prospects', { open: null })
  const openLetter = id => go('letters', { letter: id })
  const openMail = tab => go('mail', { tab: tab === 'next' ? null : tab })
  const pickStage = name => {
    setStage(name)
    go('prospects', { open: null })
  }

  // The Letters view opens on the letter the address names, or on the first
  // live one, so the stage is never an empty frame beside the list.
  useEffect(() => {
    if (view !== 'letters' || !variants.length) return
    const named = letterParam
      ? variants.find(entry => entry.id === letterParam && !entry.holdout)
      : null
    const first =
      named ??
      variants.find(entry => !entry.holdout && entry.status === 'live') ??
      variants.find(entry => !entry.holdout)
    if (first && first.id !== selected && previewing !== first.id) previewVariant(first.id)
  }, [view, letterParam, variants, selected, previewing, previewVariant])
  const staged = selected ? (variants.find(entry => entry.id === selected) ?? null) : null
  const stagedResults = staged
    ? ((mail?.results || []).find(row => row.id === staged.id) ?? null)
    : null

  const saveSettings = async event => {
    event.preventDefault()
    const answer = await act(
      {
        action: 'settings',
        daily_cap: draft.daily_cap === '' ? 0 : Number(draft.daily_cap),
        towns: draft.towns,
        trades: draft.trades,
        from_name: draft.from_name,
        from_address: draft.from_address,
      },
      'settings'
    )
    if (answer?.settings) setEdited(null)
  }

  const typeInto = key => event =>
    setBusiness(current => ({ ...current, [key]: event.target.value }))

  // A filed business opens on its own profile, which is the section's account
  // of where a row stands. Nothing else here says a change went through, and a
  // form that empties itself says only that the typing has gone.
  const submitAdd = async event => {
    event.preventDefault()
    const answer = await act({ action: 'add', ...business }, 'add')
    if (!answer?.prospect) return
    setBusiness(BLANK_BUSINESS)
    setPanel(null)
    openProspect(answer.prospect.id)
  }

  const runJob = async name => {
    setNotes(current => ({ ...current, [name]: null }))
    const answer = await run(name)
    setNotes(current => ({ ...current, [name]: runNote(answer) }))
  }

  // A refusal with nothing behind it is the whole answer, so it is shown in
  // place of the page rather than above an empty one.
  if (error && !data) return <SectionNotice>{error}</SectionNotice>

  const open = profile?.prospect || null
  const lead = open ? opportunityOf(open) : null
  const segment = open ? SEGMENT[segmentOf(open)] : null
  const messages = profile?.messages || []

  const views = VIEWS.map(one =>
    one.key === 'mail'
      ? { ...one, count: fullCount(mail?.next_total), loading: mailLoading }
      : one.key === 'prospects'
        ? { ...one, count: fullCount(total), loading }
        : one.key === 'letters'
          ? { ...one, count: fullCount(variants.length), loading }
          : one
  )

  return (
    <ConsolePage>
      <ConsoleError>{error}</ConsoleError>

      <m.div {...fadeInUp} className="console-stats" aria-busy={loading}>
        <StatCard
          label="Prospects"
          value={fullCount(total)}
          caption="businesses found"
          loading={loading}
        />
        <StatCard
          label="Strong Leads"
          value={fullCount(data?.strong_leads)}
          caption="scored and slow"
          tone={data?.strong_leads ? 'good' : 'plain'}
          loading={loading}
        />
        <StatCard
          label="Contacted Today"
          value={`${fullCount(today)} / ${fullCount(cap)}`}
          caption="first letters since midnight"
          tone={cap && today >= cap ? 'warn' : 'plain'}
          loading={loading}
        />
        <StatCard
          label="Replied"
          value={fullCount(data?.replied)}
          caption={`of ${fullCount(data?.contacted_ever)} contacted`}
          tone={data?.replied ? 'good' : 'plain'}
          loading={loading}
        />
        <StatCard
          label="Reply Rate"
          value={percent(data?.reply_rate)}
          caption="of all contacted"
          tone={data?.reply_rate ? 'good' : 'plain'}
          loading={loading}
        />
      </m.div>

      <ViewNav views={views} current={view} onPick={key => go(key)} label="Outreach views" />

      {view === 'overview' ? (
        <>
          {/* The three readings that decide whether anything is happening at
              all - whether sourcing is on, whether sending is on, and whether
              any job needs looking at - and the way in by hand. */}
          <m.div {...fadeInUp} className="console-card">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
              <button type="button" onClick={() => go('jobs')} className={QUIET}>
                <Play className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Jobs
                {/* Read before the board lands, every job has no last run and
                    none of them is watched, which the state reads as stalled.
                    An amber count of jobs in trouble is the one chip here
                    worth acting on, so it waits for the runs it is counting. */}
                {loading ? (
                  <SkeletonBar className="w-14" />
                ) : (
                  jobs && <Chip tone={jobs.tone}>{jobs.label}</Chip>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPanel('add')}
                aria-haspopup="dialog"
                className={QUIET}
              >
                <Plus className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Add Prospect
              </button>

              {/* A switch read before the settings land is a switch reported
                  off, which is the one reading a reader acts on. It waits with
                  the rest of the strip instead. */}
              <span className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:ml-auto">
                <span className="inline-flex items-center gap-1.5">
                  <span className={`${MONO_LABEL} text-paper-faint`}>Sourcing</span>
                  {loading ? (
                    <SkeletonBar className="w-8" />
                  ) : (
                    <Chip tone={sourcing ? 'good' : 'muted'}>{sourcing ? 'On' : 'Off'}</Chip>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className={`${MONO_LABEL} text-paper-faint`}>Sending</span>
                  {loading ? (
                    <SkeletonBar className="w-8" />
                  ) : (
                    <Chip tone={sending ? 'good' : 'muted'}>{sending ? 'On' : 'Off'}</Chip>
                  )}
                </span>
                {loading ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`${MONO_LABEL} text-paper-faint`}>Saved</span>
                    <SkeletonBar className="w-12" />
                  </span>
                ) : (
                  <Meta
                    label="Saved"
                    value={settings?.updated_at ? since(settings.updated_at) : 'never'}
                  />
                )}
              </span>
            </div>
          </m.div>

          <TodayPanel mail={mail} loading={mailLoading} error={mailError} onOpenMail={openMail} />

          <Panel title="Pipeline" aside={`${fullCount(total)} in all`} loading={loading}>
            {/* Five rows a column at the width a second column fits, so the ten
                stages read down the first and on down the second, which is the
                order the pipeline runs in. Picking a stage opens the Prospects
                view narrowed to it. */}
            <ul className="sm:grid sm:grid-flow-col sm:grid-rows-5">
              {STAGE_ORDER.map(name => (
                <StageRow
                  key={name}
                  name={name}
                  count={counts[name] || 0}
                  peak={peak}
                  picked={stage === name}
                  loading={loading}
                  onPick={pickStage}
                />
              ))}
            </ul>
            {sampled && (
              <PanelFoot>
                <p className="leading-relaxed">
                  These figures are taken over the {fullCount(data.summarised)} most recent
                  prospects of {fullCount(total)}. The Prospects view reads the whole of it.
                </p>
              </PanelFoot>
            )}
            <details className="border-hair-paper border-t px-5 py-3">
              <summary className={`${MONO_LABEL} text-paper-faint cursor-pointer select-none`}>
                What the Stages Mean
              </summary>
              <dl className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {STAGE_ORDER.map(name => (
                  <div key={name} className="grid gap-0.5">
                    <dt className={`${MONO_LABEL} text-ink-paper`}>{STAGE[name].label}</dt>
                    <dd className="text-[13px] leading-relaxed text-paper-soft">
                      {STAGE[name].caption}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          </Panel>
        </>
      ) : null}

      {view === 'mail' ? (
        <MailPanel
          mail={mail}
          error={mailError}
          loading={mailLoading}
          half={half}
          onHalf={openMail}
          letters={variants}
          onOpenProspect={openProspect}
          onOpenLetter={openLetter}
        />
      ) : null}

      {view === 'prospects' ? (
        open || profileLoading || profileError ? (
          <Panel
            title="Prospect Profile"
            aside={open ? [open.town, open.trade].filter(Boolean).join(' · ') : undefined}
            busy={profileLoading}
          >
            <div className="border-hair-paper border-b px-5 py-3">
              <button type="button" onClick={closeProspect} className={QUIET}>
                <ArrowLeft className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Back to List
              </button>
            </div>

            {profileError ? (
              <p className="px-5 py-12 text-center text-[13px] text-paper-soft">{profileError}</p>
            ) : profileLoading ? (
              <p className="px-5 py-12 text-center text-[13px] text-paper-soft">
                Reading this prospect
              </p>
            ) : (
              <>
                <div className="border-hair-paper grid gap-4 border-b px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Fact label="Business">{open.name}</Fact>
                  <Fact label="Stage">
                    <StageChip stage={open.stage} />
                  </Fact>
                  <Fact label="Opportunity">
                    <OpportunityMark lead={lead} />
                    <span className="text-paper-faint mt-1.5 block text-[12px] leading-relaxed">
                      {lead.caption}
                    </span>
                    {open.audit_at && (
                      <span className="text-paper-faint block text-[12px]">
                        taken {stamp(open.audit_at)}
                      </span>
                    )}
                  </Fact>
                  <Fact label="Kind">
                    <SegmentChip prospect={open} />
                    <span className="text-paper-faint mt-1.5 block text-[12px] leading-relaxed">
                      {segment.caption}
                    </span>
                  </Fact>
                  <Fact label="Letter">
                    {open.variant_id ? (
                      <LetterLink id={open.variant_id} letters={variants} onOpen={openLetter} />
                    ) : (
                      'none given yet'
                    )}
                    {typeof open.step === 'number' && open.step > 0 ? (
                      <span className="text-paper-faint mt-1.5 block text-[12px] leading-relaxed">
                        {fullCount(open.step)} of the chain sent
                        {open.next_due_at
                          ? `, the next owed ${stamp(open.next_due_at)}`
                          : ', nothing more owed'}
                      </span>
                    ) : null}
                  </Fact>
                  <Fact label="Address">{open.address}</Fact>
                  <Fact label="Town">{open.town}</Fact>
                  <Fact label="Trade">{open.trade}</Fact>
                  <Fact label="Phone">{open.phone}</Fact>
                  <Fact label="Website">
                    {open.website ? (
                      <a
                        href={open.website}
                        target="_blank"
                        rel="noreferrer noopener"
                        title={open.website}
                        className="flex max-w-full items-center gap-1.5 text-accent"
                      >
                        <span className="truncate">{open.website}</span>
                        <ExternalLink
                          className="h-3 w-3 flex-shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </a>
                    ) : null}
                  </Fact>
                  <Fact label="Email">
                    {open.email ? (
                      <>
                        <Capped>{open.email}</Capped>
                        <span className="text-paper-faint block text-[12px]">
                          found by {open.email_source || 'an unrecorded step'}
                        </span>
                        <Verdict prospect={open} />
                      </>
                    ) : (
                      'No address found'
                    )}
                  </Fact>
                  <Fact label="Found">{stamp(open.created_at)}</Fact>
                  <Fact label="Contacted">{stamp(open.contacted_at)}</Fact>
                  <Fact label="Replied">{stamp(open.replied_at)}</Fact>
                  <Fact label="Bounced">{stamp(open.bounced_at)}</Fact>
                  <Fact label="Source">{SOURCE[open.source] ?? open.source ?? '—'}</Fact>
                  <Fact label="Place ID">
                    <span className="font-mono text-[12px]">{open.place_id || '—'}</span>
                  </Fact>
                  {open.skip_reason && <Fact label="Skip Reason">{open.skip_reason}</Fact>}
                  <p className="text-paper-faint text-[12px] leading-relaxed sm:col-span-2 lg:col-span-3">
                    {SCALE}
                  </p>
                </div>

                <div className="border-hair-paper grid gap-2.5 border-b px-5 py-4">
                  {open.stage === 'unsubscribed' ? (
                    <p className="text-[13px] leading-relaxed text-paper-soft">
                      This business asked for no further contact. Nothing further is written or sent
                      for it, and the address stays suppressed against every list.
                    </p>
                  ) : open.stage === 'skipped' ? (
                    <p className="text-[13px] leading-relaxed text-paper-soft">
                      This business is out of the pipeline. Nothing further is written or sent for
                      it.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-end gap-2.5">
                        <label className="min-w-[12rem] flex-1">
                          <span className={`${MONO_LABEL} text-paper-faint mb-1.5 block`}>
                            Reason
                          </span>
                          <input
                            type="text"
                            value={reason}
                            onChange={event => setReason(event.target.value)}
                            placeholder="why this one is out"
                            className={FIELD}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={acting === 'skip'}
                          onClick={() => act({ action: 'skip', id: open.id, reason }, 'skip')}
                          className={`${QUIET} hover:text-[color:var(--warn)]`}
                        >
                          <Ban className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          {acting === 'skip' ? 'Skipping' : 'Skip This Prospect'}
                        </button>
                      </div>
                      <p className="text-[13px] leading-relaxed text-paper-soft">
                        Skipping takes this business out of the pipeline. Nothing further is written
                        or sent for it, and the reason stays on the row.
                      </p>
                    </>
                  )}
                </div>

                <header className="border-hair-paper flex items-center justify-between gap-3 border-b px-5 py-3">
                  <h3 className={`${MONO_LABEL} text-ink-paper`}>Messages</h3>
                  <p className={`${MONO_LABEL} text-paper-faint`}>
                    {messages.length ? `${fullCount(messages.length)} in all` : 'none yet'}
                  </p>
                </header>

                {messages.length ? (
                  <ul>
                    {messages.map(message => (
                      <Message
                        key={message.id}
                        message={message}
                        step={stepOfMessage(message, variants)}
                        letters={variants}
                        onOpenLetter={openLetter}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="px-5 py-10 text-center text-[13px] text-paper-soft">
                    Nothing has been written to this business yet. A drafted message appears here in
                    full once the send job writes one.
                  </p>
                )}
              </>
            )}
          </Panel>
        ) : (
          <Panel
            title="Prospects"
            loading={loading}
            aside={filtering ? `${fullCount(matching)} matching` : `${fullCount(total)} on file`}
          >
            {/* The search field earns its place on the page - it is typed into
                on nearly every visit - and the five that narrow the table sit
                behind the button beside it. What is currently on is listed
                underneath, so a table missing rows always says why. */}
            <div className="border-hair-paper grid gap-2.5 border-b px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-w-[11rem] flex-1">
                  <span className="sr-only">Search Prospects</span>
                  <input
                    type="search"
                    value={typed}
                    onChange={event => setTyped(event.target.value)}
                    placeholder="Search by name or address"
                    className={FIELD}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPanel('filters')}
                  aria-haspopup="dialog"
                  className={QUIET}
                >
                  <SlidersHorizontal className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  Filters
                  {narrowing.length > 0 && <Chip tone="accent">{fullCount(narrowing.length)}</Chip>}
                </button>
                <button
                  type="button"
                  onClick={() => setPanel('add')}
                  aria-haspopup="dialog"
                  className={QUIET}
                >
                  <Plus className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  Add Prospect
                </button>
              </div>

              {narrowing.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {narrowing.map(one => (
                    <FilterChip
                      key={one.key}
                      label={one.label}
                      name={one.name}
                      onClear={one.clear}
                    />
                  ))}
                  <button type="button" onClick={clearFilters} className={`${QUIET} px-2.5`}>
                    Clear All
                  </button>
                </div>
              )}
            </div>

            {/* Seven columns, of which five hold a word and one a date, so the
                table fits the work column and scrolls inside itself only on a
                phone. The one column with no natural limit is the business
                name, and it is capped rather than left to decide the width of
                the other six. */}
            <div className="overflow-x-auto">
              <table
                className="w-full min-w-[800px] border-collapse text-[13px]"
                aria-busy={loading}
              >
                <thead>
                  <tr>
                    <th scope="col" className={TH}>
                      Business
                    </th>
                    <th scope="col" className={TH}>
                      Town
                    </th>
                    <th scope="col" className={TH}>
                      Trade
                    </th>
                    <th scope="col" className={TH}>
                      Stage
                    </th>
                    <th scope="col" className={TH}>
                      Opportunity
                    </th>
                    <th scope="col" className={TH}>
                      Kind
                    </th>
                    <th scope="col" className={`${TH} text-right`}>
                      Contacted
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <SkeletonRows cols={7} rows={5} />
                  ) : prospects.length ? (
                    prospects.map(row => (
                      <tr
                        key={row.id}
                        className="border-hair-paper border-t align-top transition-colors duration-150 hover:bg-[color:var(--console-row-hover)]"
                      >
                        <td className={CELL}>
                          <button
                            type="button"
                            onClick={() => openProspect(row.id)}
                            title={row.name || 'Unnamed business'}
                            className="block max-w-[14rem] truncate text-left font-medium text-ink-paper hover:text-accent"
                          >
                            {row.name || 'Unnamed business'}
                          </button>
                        </td>
                        <td className={`${CELL} text-paper-soft`}>
                          <span className="block max-w-[8rem] truncate" title={row.town || ''}>
                            {row.town || '—'}
                          </span>
                        </td>
                        <td className={`${CELL} text-paper-soft`}>
                          <span className="block max-w-[8rem] truncate" title={row.trade || ''}>
                            {row.trade || '—'}
                          </span>
                        </td>
                        <td className={CELL}>
                          <StageChip stage={row.stage} />
                        </td>
                        <td className={CELL}>
                          <OpportunityMark lead={opportunityOf(row)} />
                        </td>
                        <td className={CELL}>
                          <SegmentChip prospect={row} />
                        </td>
                        <td className={`${CELL} whitespace-nowrap text-right text-paper-soft`}>
                          {day(row.contacted_at)}
                        </td>
                      </tr>
                    ))
                  ) : filtering ? (
                    <EmptyRow cols={7}>
                      No businesses match. Widen the search or clear a filter.
                    </EmptyRow>
                  ) : (
                    <EmptyRow cols={7}>
                      <span className="grid justify-items-center gap-3">
                        <span>
                          Every business the Source job finds appears here, newest first, with the
                          stage it stands at and what its site scored.
                        </span>
                        <button
                          type="button"
                          disabled={running.includes('source')}
                          onClick={() => runJob('source')}
                          className={QUIET}
                        >
                          <Play className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          {running.includes('source') ? 'Running' : 'Run Source'}
                        </button>
                      </span>
                    </EmptyRow>
                  )}
                </tbody>
              </table>
            </div>

            <PanelFoot>
              <p className="leading-relaxed">{SCALE}</p>
            </PanelFoot>

            {pages > 1 && (
              <PanelFoot>
                <p className={`${MONO_LABEL} text-paper-faint`}>
                  Page {fullCount(page + 1)} of {fullCount(pages)}
                </p>
                <span className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page === 0}
                    onClick={() => setPage(current => Math.max(0, current - 1))}
                    className={QUIET}
                  >
                    <ChevronLeft className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page + 1 >= pages}
                    onClick={() => setPage(current => current + 1)}
                    className={QUIET}
                  >
                    Next
                    <ChevronRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </span>
              </PanelFoot>
            )}
          </Panel>
        )
      ) : null}

      {view === 'letters' ? (
        <ConsoleSplit
          list={
            <Panel
              title="Letters"
              aside={`${fullCount(variants.length)} registered`}
              loading={loading}
            >
              {loading ? (
                <div className="grid gap-3 px-5 py-4">
                  <SkeletonBar className="w-full max-w-[26rem]" />
                  <SkeletonBar className="w-full max-w-[22rem]" />
                </div>
              ) : (
                <ul>
                  <li className="border-hair-paper border-b px-5 py-3">
                    <p className="text-[12px] leading-relaxed text-paper-soft">
                      Each new business gets a first letter, drawn from the ones switched on for its
                      kind by their shares, then a follow-up every {FOLLOW_UP_DAYS} days drawn the
                      same way, until it replies or the chain runs out. Press a name to read it.
                    </p>
                  </li>
                  {SEGMENT_ORDER.map(kind => {
                    const letters = variants.filter(
                      entry => entry.segment === kind && !entry.holdout
                    )
                    const holdout = variants.find(entry => entry.segment === kind && entry.holdout)
                    if (!letters.length && !holdout) return null
                    return (
                      <li key={kind} className="border-hair-paper border-b py-1 last:border-b-0">
                        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-5 pt-3">
                          <span className={`${MONO_LABEL} text-ink-paper`}>
                            {SEGMENT[kind].label}
                          </span>
                          <span className="text-paper-faint text-[11px]">
                            {SEGMENT[kind].caption}
                          </span>
                        </span>
                        {[...new Set(letters.map(entry => entry.step ?? 1))]
                          .sort((one, two) => one - two)
                          .map(step => {
                            const atStep = letters.filter(entry => (entry.step ?? 1) === step)
                            const held = step === 1 ? holdout : null
                            return (
                              <div key={step} className="pt-2">
                                <div className="grid gap-2 px-5 pb-2">
                                  <span className="text-paper-faint text-[11px] font-medium uppercase tracking-[0.08em]">
                                    {stepLabel(step)}
                                  </span>
                                  <SplitBar letters={atStep} holdout={held} entries={variants} />
                                </div>
                                <ul className="divide-hair-paper divide-y">
                                  {atStep.map((entry, at) => (
                                    <LetterRow
                                      key={entry.id}
                                      variant={entry}
                                      entries={variants}
                                      tone={LETTER_TONES[at % LETTER_TONES.length]}
                                      selected={selected === entry.id}
                                      saving={acting === `variant:${entry.id}`}
                                      onOpen={openLetter}
                                      onSet={setters[entry.id]}
                                    />
                                  ))}
                                  {held ? (
                                    <HoldRow
                                      variant={held}
                                      entries={variants}
                                      saving={acting === `variant:${held.id}`}
                                      onSet={setters[held.id]}
                                    />
                                  ) : null}
                                </ul>
                              </div>
                            )
                          })}
                      </li>
                    )
                  })}
                </ul>
              )}
              <PanelFoot>
                <p className="leading-relaxed">
                  A letter switched off keeps the businesses it already went to and takes no new
                  ones, and the last letter switched on for a kind cannot be switched off. Hold back
                  is the share of a kind given no letter at all, so the letters have something to be
                  measured against. The words are code and are not edited here.
                </p>
              </PanelFoot>
            </Panel>
          }
        >
          <Panel title="The Letter" aside={staged ? staged.name : undefined} loading={loading}>
            <div className="flex h-[72dvh] min-h-[32rem] flex-col">
              {staged ? (
                <LetterSheet
                  variant={staged}
                  preview={preview}
                  rendering={previewing === staged.id}
                  part={part}
                  onPart={setPart}
                  onProof={proofVariant}
                  proofing={acting === `proof:${staged.id}`}
                  proofed={proofed?.id === staged.id ? proofed : null}
                  results={stagedResults}
                  onResults={() => openMail('variants')}
                />
              ) : (
                <p className="px-5 py-10 text-center text-[13px] text-paper-soft">
                  Press a letter's name to read it as it would arrive.
                </p>
              )}
            </div>
          </Panel>
        </ConsoleSplit>
      ) : null}

      {view === 'jobs' ? (
        <Panel title="Jobs" aside="the last five runs of each" loading={loading}>
          {loading ? (
            <JobPlaceholder rows={JOB_ORDER.length} />
          ) : (
            <ul>
              {JOB_ORDER.map(name => (
                <JobRow
                  key={name}
                  name={name}
                  history={runs[name] || []}
                  watched={name === 'source' ? sourcing : name === 'send' ? sending : true}
                  running={running.includes(name)}
                  note={notes[name]}
                  onRun={runJob}
                />
              ))}
            </ul>
          )}
          <PanelFoot>
            <p className="leading-relaxed">
              A job whose last run is more than a day old is marked in amber while its switch is on,
              which is how a job that stopped without failing becomes visible. Running one by hand
              does the same work the schedule does, on the same limits.
            </p>
          </PanelFoot>
        </Panel>
      ) : null}

      {view === 'settings' ? (
        <Panel
          title="Settings"
          aside={settings?.updated_at ? `saved ${since(settings.updated_at)}` : 'never saved'}
          loading={loading}
        >
          <Switch
            name="Sourcing"
            on={sourcing}
            loading={loading}
            busy={acting === 'sourcing_enabled'}
            onToggle={() => toggle('sourcing_enabled', !sourcing)}
            note={
              sourcing
                ? 'Sourcing is on. New businesses are being found in the towns and trades below and added at the found stage.'
                : 'Sourcing is off. No new businesses are being found, and the ones already on file stay where they are.'
            }
          />
          <Switch
            name="Sending"
            on={sending}
            loading={loading}
            busy={acting === 'sending_enabled'}
            onToggle={() => toggle('sending_enabled', !sending)}
            note={
              sending
                ? `Sending is on. Messages are written and go out to the addresses on file, up to ${fullCount(cap)} first letters a day, and the follow-ups owed go after them.`
                : 'Sending is off. No email is going out and none is being written. Businesses wait at the stage before sending until it is switched on.'
            }
          />
          <Switch
            name="Auto Ramp"
            on={ramping && !halted}
            loading={loading}
            busy={acting === 'ramp_enabled'}
            onToggle={() => toggle('ramp_enabled', !ramping || Boolean(halted))}
            note={
              halted
                ? `The ramp stopped and has not been restarted. ${halted}`
                : ramping
                  ? `The daily cap moves on its own each morning, up while the trailing hard-bounce rate stays under ${BOUNCE_STEPS_UNDER}% and back down if it passes ${BOUNCE_ROLLS_BACK_OVER}%. It climbs no further than ${RAMP_CEILING} a day.`
                  : 'The ramp is off. The daily cap stays wherever it is set until it is changed here.'
            }
          />

          {draft && (
            <form onSubmit={saveSettings} className="grid gap-4 px-5 py-4">
              <label className="grid gap-1.5 sm:max-w-[12rem]">
                <span className={`${MONO_LABEL} text-paper-faint`}>Daily Cap</span>
                <input
                  type="number"
                  min="0"
                  max={CAP_MAX}
                  step="1"
                  value={draft.daily_cap}
                  onChange={event => setEdited({ ...draft, daily_cap: event.target.value })}
                  className={FIELD}
                />
                <span className="text-paper-faint text-[12px] leading-relaxed">
                  The most first letters that go out in one day, counted from midnight Central. Up
                  to {fullCount(CAP_MAX)}. The day is spaced out by this number, so a rise takes
                  effect the next morning and a fall takes effect at once. Follow-ups are outside
                  it.
                </span>
                {/* The field holds the cap in force, which is the number the day
                    is being spaced by. A raise taken while the window was open is
                    not that number yet, and showing it in the field would say
                    today is sending at it. */}
                {settings?.daily_cap_next != null && (
                  <span className="text-[12px] leading-relaxed text-[color:var(--accent)]">
                    {fullCount(settings.daily_cap_next)} a day starts tomorrow morning. Today keeps
                    the {fullCount(settings.daily_cap ?? 0)} it was laid out for.
                  </span>
                )}
              </label>

              <ListField
                label="Towns"
                placeholder="Add a town"
                entries={draft.towns}
                max={LIST_MAX}
                onChange={towns => setEdited({ ...draft, towns })}
                note={`Where sourcing looks. Every town is searched for every trade, which is ${fullCount(draft.towns.length * draft.trades.length)} searches in all.`}
              />
              <ListField
                label="Trades"
                placeholder="Add a trade"
                entries={draft.trades}
                max={LIST_MAX}
                onChange={trades => setEdited({ ...draft, trades })}
                note="What sourcing looks for in each town. A trade is the words a search would use, such as plumber or roofing contractor."
              />

              <label className="grid gap-1.5">
                <span className={`${MONO_LABEL} text-paper-faint`}>From Name</span>
                <input
                  type="text"
                  value={draft.from_name}
                  onChange={event => setEdited({ ...draft, from_name: event.target.value })}
                  className={FIELD}
                />
                <span className="text-paper-faint text-[12px] leading-relaxed">
                  The name a recipient sees in their inbox.
                </span>
              </label>
              <label className="grid gap-1.5">
                <span className={`${MONO_LABEL} text-paper-faint`}>From Address</span>
                <input
                  type="email"
                  value={draft.from_address}
                  onChange={event => setEdited({ ...draft, from_address: event.target.value })}
                  placeholder="name@example.com"
                  className={FIELD}
                />
                <span className="text-paper-faint text-[12px] leading-relaxed">
                  The address messages are sent from and replies come back to.
                </span>
              </label>

              <button
                type="submit"
                disabled={acting === 'settings'}
                className={`${BUTTON} justify-self-start`}
              >
                {acting === 'settings' ? 'Saving' : 'Save Settings'}
              </button>
            </form>
          )}
        </Panel>
      ) : null}

      <SidePanel
        open={panel === 'filters'}
        title="Filters"
        aside={filtering ? `${fullCount(matching)} matching` : `${fullCount(total)} on file`}
        onClose={() => setPanel(null)}
        loading={loading}
      >
        <div className="grid gap-4 px-5 py-4">
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Stage</span>
            <select
              value={stage}
              onChange={event => setStage(event.target.value)}
              className={`${SELECT} w-full`}
            >
              <option value="">Every Stage</option>
              {STAGE_ORDER.map(name => (
                <option key={name} value={name}>
                  {STAGE[name].label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Town</span>
            <select
              value={town}
              onChange={event => setTown(event.target.value)}
              className={`${SELECT} w-full`}
            >
              <option value="">Every Town</option>
              {towns.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Trade</span>
            <select
              value={trade}
              onChange={event => setTrade(event.target.value)}
              className={`${SELECT} w-full`}
            >
              <option value="">Every Trade</option>
              {trades.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Opportunity</span>
            <select
              value={band}
              onChange={event => setBand(event.target.value)}
              className={`${SELECT} w-full`}
            >
              <option value="">Every Opportunity</option>
              {OPPORTUNITY_BANDS.map(name => (
                <option key={name} value={name}>
                  {OPPORTUNITY[name].label}
                </option>
              ))}
            </select>
            <span className="text-paper-faint text-[12px] leading-relaxed">{SCALE}</span>
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Sort Order</span>
            <select
              value={sort}
              onChange={event => setChosenSort(event.target.value)}
              className={`${SELECT} w-full`}
            >
              <option value="opportunity">Best Lead First</option>
              <option value="newest">Newest First</option>
            </select>
          </label>
          <button
            type="button"
            disabled={!narrowing.length}
            onClick={clearFilters}
            className={`${QUIET} justify-self-start`}
          >
            Clear All
          </button>
        </div>
      </SidePanel>

      {/* The way in for a business no search returned. The fields are the ones
          a map result carries, so a row filed here is the same shape as every
          other row at the found stage and every job downstream reads it
          without knowing which way it arrived. */}
      <SidePanel open={panel === 'add'} title="Add Prospect" onClose={() => setPanel(null)}>
        <form onSubmit={submitAdd} className="grid gap-4 px-5 py-4">
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Business Name</span>
            <input
              required
              type="text"
              value={business.name}
              onChange={typeInto('name')}
              className={FIELD}
            />
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Town</span>
            <input
              type="text"
              value={business.town}
              onChange={typeInto('town')}
              className={FIELD}
            />
            <span className="text-paper-faint text-[12px] leading-relaxed">
              The town the business trades in. The message names it, and the chain rules count it.
            </span>
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Trade</span>
            <input
              type="text"
              value={business.trade}
              onChange={typeInto('trade')}
              className={FIELD}
            />
            <span className="text-paper-faint text-[12px] leading-relaxed">
              What the business does, in the words a search would use, such as plumber or roofing
              contractor.
            </span>
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Website</span>
            <input
              type="text"
              value={business.website}
              onChange={typeInto('website')}
              placeholder="example.com"
              className={FIELD}
            />
            <span className="text-paper-faint text-[12px] leading-relaxed">
              The site enrichment reads an address off and the audit measures. Left out, enrichment
              looks for one.
            </span>
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Postal Address</span>
            <input
              type="text"
              value={business.address}
              onChange={typeInto('address')}
              className={FIELD}
            />
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Phone</span>
            <input
              type="tel"
              value={business.phone}
              onChange={typeInto('phone')}
              className={FIELD}
            />
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Contact Address</span>
            <input
              type="email"
              value={business.email}
              onChange={typeInto('email')}
              placeholder="name@example.com"
              className={FIELD}
            />
            <span className="text-paper-faint text-[12px] leading-relaxed">
              Where a message would go, where it is already known. One that has asked to be left
              alone is refused; one left blank is found by enrichment.
            </span>
          </label>

          {/* The panel covers the page, and with it the notice at the top of
              the page that every other refusal is read from. A business
              already on file is the ordinary answer here, so it is said where
              the typing is. */}
          {error && (
            <p className={`${MONO_LABEL} text-[color:var(--warn)]`} role="status">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={acting === 'add'}
            className={`${BUTTON} justify-self-start`}
          >
            <Plus className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
            {acting === 'add' ? 'Adding' : 'Add Prospect'}
          </button>
          <p className="text-[13px] leading-relaxed text-paper-soft">
            The business enters at the found stage. Enrichment, the address check and the audit take
            it from there on their own schedules, and nothing is sent to it until they have.
          </p>
        </form>
      </SidePanel>
    </ConsolePage>
  )
}
