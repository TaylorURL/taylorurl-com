import { useMemo } from 'react'
import { useSession } from '@hooks/sessions/useSession'
import { useNow } from '@hooks/console/useNow'
import { ago } from '@utils/console/ElapsedUtility'
import { useServerFeed } from '@hooks/console/useServerFeed'
import { formatInstant } from '@lib/utils/time/ZoneUtility.js'
import { Badge } from '../../../../components/console/Badge'
import { BigFigure } from '../../../../components/console/BigFigure'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { Metric } from '../../../../components/console/Metric'
import { PageHead } from '../../../../components/console/PageHead'
import { Panel } from '../../../../components/console/Panel'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonBar } from '../../../../components/console/SkeletonBar'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { Track } from '../../../../components/console/Track'

const STATE = {
  operational: { label: 'Running', tone: 'good' },
  degraded: { label: 'Behind', tone: 'warn' },
  down: { label: 'Stopped', tone: 'bad' },
}

const OVERALL = {
  operational: { label: 'Healthy', color: 'green' },
  degraded: { label: 'Needs A Look', color: 'yellow' },
  down: { label: 'In Trouble', color: 'red' },
}

// The server rebuilds every 30 s and this page polls every 20 s, so 5 min only passes when something stopped.
const STALE_AFTER_MS = 5 * 60_000

// Problems first: a stopped routine at the bottom of a long list goes unseen.
// Unknown states rank with the ones that are behind.
const RANK = { down: 0, degraded: 1, operational: 2 }

function until(value, now) {
  if (!value) return null
  const seconds = Math.round((new Date(value).getTime() - now) / 1000)
  if (seconds <= 0) return 'due now'
  if (seconds < 60) return `in ${seconds}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `in ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `in ${hours}h`
  return `in ${Math.round(hours / 24)}d`
}

function uptimeSince(bootedAt, now) {
  if (!bootedAt) return '—'
  const minutes = Math.max(0, Math.round((now - new Date(bootedAt).getTime()) / 60000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours}h ${minutes % 60}m`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

function when(value) {
  if (!value) return '—'
  return formatInstant(value, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function gigabytes(value) {
  if (value === null || value === undefined) return '—'
  return `${Math.round(value)} GB`
}

function asGigabytes(mb) {
  if (mb === null || mb === undefined) return '—'
  return `${(mb / 1024).toFixed(1)} GB`
}

// Yellow and red are for a reading that needs somebody; anything lower stays pale.
function pressure(percent, warn, bad) {
  if (percent >= bad) return 'red'
  return percent >= warn ? 'yellow' : undefined
}

// A service reports when it started, not a last run: "last run 11 days ago" would read as dead.
function lastLine(routine, now) {
  if (routine.since) return `up ${uptimeSince(routine.since, now)}`
  const last = ago(routine.last_run, now)
  if (last) return last
  // A sweep with nothing to do leaves no record, so a missing last run is normal.
  if (routine.kind === 'sweep') return 'silent unless it acts'
  return 'no run recorded'
}

function nextLine(routine, now) {
  if (routine.kind === 'service') return 'always on'
  return until(routine.next_run, now) || 'on its schedule'
}

function Moment({ name, line, at }) {
  return (
    <span className="min-w-0 text-paper-soft lg:text-[16px] lg:text-[color:var(--paper-ink)]">
      <span className="lg:hidden">{name} </span>
      {line}
      {at && <small className="!hidden lg:!block">{when(at)}</small>}
    </span>
  )
}

function RoutineRow({ routine, now }) {
  const state = STATE[routine.state] || STATE.degraded
  const trouble = routine.state !== 'operational' && routine.detail
  return (
    <li className="console-row !pl-5 [--row:minmax(0,1fr)_auto] lg:[--row:minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_96px]">
      <span className="col-start-1 row-start-1 lg:col-start-auto lg:row-start-auto">
        <b title={routine.label}>{routine.label}</b>
        <small className="!whitespace-normal lg:!whitespace-nowrap" title={routine.does}>
          {routine.does}
        </small>
      </span>
      <span className="col-span-2 flex flex-wrap gap-x-4 text-[15px] lg:contents">
        <span className="min-w-0 lg:text-[16px]">{routine.cadence}</span>
        <Moment name="Last:" line={lastLine(routine, now)} at={routine.last_run} />
        <Moment name="Next:" line={nextLine(routine, now)} at={routine.next_run} />
      </span>
      <span className="col-start-2 row-start-1 lg:col-start-auto lg:row-start-auto lg:text-right">
        <Badge tone={state.tone} title={routine.detail}>
          {state.label}
        </Badge>
      </span>
      {trouble && <p className="console-trouble">{routine.detail}</p>}
    </li>
  )
}

function Reading({ title, percent, caption, color, loading }) {
  const known = typeof percent === 'number'
  return (
    <Panel
      title={title}
      span={3}
      className="is-half"
      color={loading ? undefined : color}
      busy={loading}
    >
      <div className="mb-5 mt-2">
        <BigFigure value={known ? `${percent}%` : '—'} loading={loading} />
      </div>
      <Track share={loading || !known ? 0 : percent} />
      <p className="console-card-foot">
        {loading ? <SkeletonBar className="w-28" /> : caption || 'Not reported'}
      </p>
    </Panel>
  )
}

function powerOf(held) {
  // An unreadable reading is a gap in the report, not proof of health, so it says so.
  if (!held?.read) return 'Not readable on this machine'
  if (held.now?.length) return held.now[0]
  const since = held.since_boot?.[0]
  return since ? `Steady now. ${since.charAt(0).toUpperCase()}${since.slice(1)}.` : 'Steady'
}

export default function ServerView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const { server, error, fetchedAt, loading } = useServerFeed({
    token,
    enabled: Boolean(token),
  })
  const now = useNow(10_000)
  const routines = useMemo(
    () =>
      (server?.routines ?? [])
        .map((routine, at) => ({ routine, at }))
        .sort(
          (a, b) =>
            (RANK[a.routine.state] ?? RANK.degraded) - (RANK[b.routine.state] ?? RANK.degraded) ||
            a.at - b.at
        )
        .map(({ routine }) => routine),
    [server]
  )

  const overall = OVERALL[server?.overall] || OVERALL.degraded
  const stopped = routines.filter(routine => routine.state === 'down').length
  const behind = routines.filter(routine => routine.state === 'degraded').length
  const host = server?.host
  const temperature = server?.temperature_c

  // Age comes from the server's build time, not the fetch time: a feed can answer
  // instantly with an hour-old body.
  const builtAt = server?.updated_at ? new Date(server.updated_at).getTime() : null
  const stale = builtAt !== null && now - builtAt > STALE_AFTER_MS

  // The server sends its reasons because a full disk or weak power supply has no row
  // of its own to explain an amber tile.
  const notes = server?.notes ?? []
  const why = notes.length > 1 ? `${notes[0]}, and ${notes.length - 1} more` : notes[0]

  const running = routines.length - stopped - behind
  const memory = server?.memory
  const disk = server?.disk
  const load = server?.load

  // With no reading, show only the error: the tiles would state findings the feed never gave.
  if (error && !server) {
    return (
      <>
        <PageHead title="Server" />
        <SectionNotice title="The Server Did Not Answer">{error}</SectionNotice>
      </>
    )
  }

  return (
    <>
      <PageHead title="Server" />
      {(error || stale) && (
        <ConsoleError>
          {error ||
            `This reading is ${ago(server.updated_at, now)} and the server has not sent a newer one. Everything below describes the machine as it was then.`}
        </ConsoleError>
      )}
      <ConsolePage>
        <Panel
          title="Sunday Server"
          span={5}
          color={loading || stale ? 'navy' : overall.color}
          busy={loading}
        >
          <div className="mt-4">
            <BigFigure value={overall.label} size="word" loading={loading} />
          </div>
          <p className="console-card-foot">
            {loading ? (
              <SkeletonBar className="w-56" />
            ) : (
              why || (fetchedAt ? `Read ${ago(fetchedAt, now)}` : 'The machine overall')
            )}
          </p>
        </Panel>

        <Panel title="Routines running" span={4} color="blue" busy={loading}>
          <div className="mb-5 mt-4">
            <BigFigure value={running} loading={loading} />
          </div>
          <Track share={routines.length ? (running / routines.length) * 100 : 0} />
          <p className="console-card-foot">
            {loading ? (
              <SkeletonBar className="w-40" />
            ) : (
              [
                `of ${routines.length}`,
                stopped && `${stopped} stopped`,
                behind && `${behind} behind`,
              ]
                .filter(Boolean)
                .join(', ')
            )}
          </p>
        </Panel>

        <Panel title="Up for" span={3} color="navy" busy={loading}>
          <div className="mt-4">
            <BigFigure value={uptimeSince(host?.booted_at, now)} size="md" loading={loading} />
          </div>
          <p className="console-card-foot">
            {loading ? (
              <SkeletonBar className="w-32" />
            ) : host?.booted_at ? (
              `Since ${when(host.booted_at)}`
            ) : (
              'Start time not reported'
            )}
          </p>
        </Panel>

        <Reading
          title="Load"
          percent={load?.percent}
          caption={load?.cores === undefined ? null : `Across ${load.cores} cores`}
          color={pressure(load?.percent, 80, 150)}
          loading={loading}
        />
        <Reading
          title="Disk used"
          percent={disk?.percent}
          caption={disk?.free_gb === undefined ? null : `${gigabytes(disk.free_gb)} free`}
          color={pressure(disk?.percent, 80, 92)}
          loading={loading}
        />
        <Reading
          title="Memory used"
          percent={memory?.percent}
          caption={memory?.total_mb === undefined ? null : `Of ${asGigabytes(memory.total_mb)}`}
          loading={loading}
        />
        <Panel title="Temperature" span={3} className="is-half" busy={loading}>
          <div className="mt-2">
            <BigFigure
              value={temperature === null || temperature === undefined ? '—' : `${temperature}°C`}
              loading={loading}
            />
          </div>
          <p className="console-card-foot">On the board</p>
        </Panel>
      </ConsolePage>

      <section aria-labelledby="server-routines">
        <header className="px-2 pb-3">
          <h2 id="server-routines" className="text-[28px] font-bold tracking-[-0.035em]">
            Routines
          </h2>
          <p className="text-[16px] text-paper-soft">
            Everything scheduled to run on the server, whether it is running, and when it last did.
          </p>
        </header>
        {loading ? (
          <SkeletonRows rows={12} />
        ) : routines.length ? (
          <ul className="console-rows">
            {routines.map(routine => (
              <RoutineRow key={routine.id} routine={routine} now={now} />
            ))}
          </ul>
        ) : (
          <p className="console-none">The server reported no routines.</p>
        )}
      </section>

      <ConsolePage>
        <Panel title="Machine">
          <dl>
            <Metric label="Power" value={powerOf(server?.throttling)} loading={loading} />
            <Metric label="Hardware" value={host?.model || '—'} loading={loading} />
            <Metric label="System" value={host?.os || '—'} loading={loading} />
            <Metric label="Kernel" value={host?.kernel || '—'} loading={loading} />
          </dl>
        </Panel>
      </ConsolePage>
    </>
  )
}
