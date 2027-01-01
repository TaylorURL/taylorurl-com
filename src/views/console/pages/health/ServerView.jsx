import { useEffect, useMemo, useRef } from 'react'
import { m } from 'framer-motion'
import { fadeInUp } from '@constants/animations/AnimationConstants'
import { useSession } from '@hooks/sessions/useSession'
import { useNow } from '@hooks/console/useNow'
import { ago } from '@utils/console/ElapsedUtility'
import { useServerFeed } from '@hooks/console/useServerFeed'
import { formatInstant } from '@lib/utils/time/ZoneUtility.js'
import { Area } from '../../../../components/console/Area'
import { Badge } from '../../../../components/console/Badge'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { Metric } from '../../../../components/console/Metric'
import { Panel } from '../../../../components/console/Panel'
import { PanelBody } from '../../../../components/console/PanelBody'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonBar } from '../../../../components/console/SkeletonBar'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { StatCard } from '../../../../components/console/StatCard'
import {
  CELL_TIGHT,
  ROW_HEIGHT,
  TH_TIGHT,
} from '../../../../constants/console/ConsoleTokenConstants'
import { recalledRows, rememberRows } from '../../../../services/console/RowMemoryService'

// A badge calls the worst state `bad` and a tile calls it `danger`, so each state carries both.
const STATE = {
  operational: { label: 'Running', tone: 'good', card: 'good' },
  degraded: { label: 'Behind', tone: 'warn', card: 'warn' },
  down: { label: 'Stopped', tone: 'bad', card: 'danger' },
}

const OVERALL = {
  operational: { label: 'Healthy', card: 'good' },
  degraded: { label: 'Needs A Look', card: 'warn' },
  down: { label: 'In Trouble', card: 'danger' },
}

// The server rebuilds every 30 s and this page polls every 20 s, so 5 min only passes when something stopped.
const STALE_AFTER_MS = 5 * 60_000

// Remembers the last render's row shape so placeholder rows match the real ones.
const ROWS_KEY = 'taylorurl_console_server_rows'

// Problems first: a stopped routine at the bottom of a scrolling table goes unseen.
// Unknown states rank with the ones that are behind.
const RANK = { down: 0, degraded: 1, operational: 2 }

// Below sm the table is one column: four columns at 375px leave a name about 50px.
const FROM_SM = 'hidden sm:table-cell'

// Cadence gets its own column only past 1360px; narrower, it sits under the state.
const FROM_WIDE = 'hidden min-[1360px]:table-cell'

const CELL = `${CELL_TIGHT} align-top`

// Must match the order of the table head's columns.
const ROUTINE_CELLS = [
  CELL,
  `${CELL} ${FROM_SM}`,
  `${CELL} ${FROM_WIDE}`,
  `${CELL} ${FROM_SM}`,
  `${CELL} ${FROM_SM}`,
]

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

function pressureTone(percent, warn, bad) {
  if (percent === null || percent === undefined) return 'plain'
  if (percent >= bad) return 'danger'
  if (percent >= warn) return 'warn'
  return 'plain'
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

function timingLine(routine, now) {
  const next = routine.kind === 'service' ? null : until(routine.next_run, now)
  return [routine.cadence, lastLine(routine, now), next && `next ${next}`]
    .filter(Boolean)
    .join(' · ')
}

function Moment({ line, at }) {
  return (
    <>
      <span className="block text-[13px] tabular-nums">{line}</span>
      {at && (
        <span className="text-paper-faint mt-0.5 block text-[11px] tabular-nums">{when(at)}</span>
      )}
    </>
  )
}

function RoutineTable({ routines, loading, now, placeholder }) {
  const body = useRef(null)

  useEffect(() => {
    if (!loading) rememberRows(ROWS_KEY, body.current)
  }, [loading, routines.length])

  return (
    <Panel
      title="Routines"
      aside={loading ? undefined : `${routines.length} on this machine`}
      loading={loading}
      area="routines"
      note="Everything scheduled to run on the server, whether it is running, and when it last did."
    >
      <PanelBody className="overflow-x-auto">
        <table className="console-table text-[13px]" aria-busy={loading}>
          <thead className="hidden sm:table-header-group">
            <tr>
              <th scope="col" className={TH_TIGHT}>
                Routine
              </th>
              <th
                scope="col"
                className={`${TH_TIGHT} ${FROM_SM} sm:w-[8.5rem] min-[1360px]:w-[7rem]`}
              >
                State
              </th>
              <th scope="col" className={`${TH_TIGHT} ${FROM_WIDE} min-[1360px]:w-[8.5rem]`}>
                Cadence
              </th>
              <th scope="col" className={`${TH_TIGHT} ${FROM_SM} sm:w-[8rem]`}>
                Last Run
              </th>
              <th scope="col" className={`${TH_TIGHT} ${FROM_SM} sm:w-[8rem]`}>
                Next Run
              </th>
            </tr>
          </thead>
          <tbody ref={body}>
            {loading && (
              <SkeletonRows
                cols={ROUTINE_CELLS}
                rows={placeholder.rows}
                height={placeholder.height}
                lastHeight={placeholder.lastHeight}
              />
            )}
            {routines.map(routine => {
              const state = STATE[routine.state] || STATE.degraded
              const trouble = routine.state !== 'operational' && routine.detail
              return (
                <tr key={routine.id} className="border-hair-paper border-t">
                  <td className={CELL}>
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0 font-medium text-ink-paper">{routine.label}</span>
                      <span className="sm:hidden">
                        <Badge tone={state.tone} title={routine.detail}>
                          {state.label}
                        </Badge>
                      </span>
                    </span>
                    <span
                      className="mt-0.5 block text-[12px] leading-snug text-paper-soft sm:truncate"
                      title={routine.does}
                    >
                      {routine.does}
                    </span>
                    {trouble && (
                      <span className="console-trouble mt-1.5">
                        <span className="console-trouble-mark" aria-hidden="true" />
                        {routine.detail}
                      </span>
                    )}
                    <span className="text-paper-faint mt-1.5 block text-[11px] tabular-nums sm:hidden">
                      {timingLine(routine, now)}
                    </span>
                  </td>
                  <td className={`${CELL} ${FROM_SM}`}>
                    <Badge tone={state.tone} title={routine.detail}>
                      {state.label}
                    </Badge>
                    <span className="text-paper-faint mt-1 block text-[11px] leading-snug min-[1360px]:hidden">
                      {routine.cadence}
                    </span>
                  </td>
                  <td className={`${CELL} ${FROM_WIDE} text-paper-mute`}>{routine.cadence}</td>
                  <td className={`${CELL} ${FROM_SM}`}>
                    <Moment line={lastLine(routine, now)} at={routine.last_run} />
                  </td>
                  <td className={`${CELL} ${FROM_SM}`}>
                    <Moment line={nextLine(routine, now)} at={routine.next_run} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </PanelBody>
    </Panel>
  )
}

function Gauge({ label, percent, caption, tone, loading }) {
  const known = typeof percent === 'number'
  const fill = { plain: 'var(--accent)', warn: 'var(--warn)', danger: 'var(--danger-on-paper)' }
  return (
    <div className="px-5 py-3">
      <div className="flex items-baseline gap-2">
        <dt className="text-paper-mute flex-1 text-[13px]">{label}</dt>
        <dd className="flex items-baseline gap-2 text-[13px] font-medium tabular-nums text-ink-paper">
          {loading ? <SkeletonBar className="my-0.5 w-14" /> : known ? `${percent}%` : '—'}
          {!loading && caption && (
            <span className="text-paper-faint text-[12px] font-normal">{caption}</span>
          )}
        </dd>
      </div>
      <span
        aria-hidden="true"
        className="mt-2 block h-1 overflow-hidden rounded-[var(--r-tiny)] bg-[color:var(--paper-hairline-strong)]"
      >
        {!loading && known && (
          <span
            className="block h-full rounded-[var(--r-tiny)] transition-[width] duration-150 ease-out-soft"
            style={{
              width: `${Math.min(100, Math.max(2, percent))}%`,
              backgroundColor: fill[tone] || fill.plain,
            }}
          />
        )}
      </span>
    </div>
  )
}

function CapacityCard({ server, loading }) {
  const disk = server?.disk
  const memory = server?.memory
  const load = server?.load
  const held = server?.throttling
  // An unreadable reading is a gap in the report, not proof of health, so it says so.
  const power = !held?.read
    ? 'Not readable on this machine'
    : held.now?.length
      ? held.now[0]
      : held.since_boot?.length
        ? 'Steady now'
        : 'Steady'
  const since = held?.read && !held.now?.length ? held.since_boot?.[0] : null
  return (
    <Panel title="Capacity" loading={loading}>
      <dl className="py-1">
        <Gauge
          label="Load"
          percent={load?.percent}
          caption={load?.cores === undefined ? undefined : `across ${load.cores} cores`}
          tone={pressureTone(load?.percent, 80, 150)}
          loading={loading}
        />
        <Gauge
          label="Disk Used"
          percent={disk?.percent}
          caption={disk?.free_gb === undefined ? undefined : `${gigabytes(disk.free_gb)} free`}
          tone={pressureTone(disk?.percent, 80, 92)}
          loading={loading}
        />
        <Gauge
          label="Memory Used"
          percent={memory?.percent}
          caption={
            memory?.total_mb === undefined ? undefined : `of ${asGigabytes(memory.total_mb)}`
          }
          tone="plain"
          loading={loading}
        />
        <div className="px-5 py-2.5">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-paper-mute text-[13px]">Power</dt>
            <dd className="text-right text-[13px] font-medium text-ink-paper">
              {loading ? <SkeletonBar className="my-0.5 w-16" /> : power}
            </dd>
          </div>
          {!loading && since && (
            <dd className="text-paper-faint mt-1 text-[12px] leading-snug">
              {since.charAt(0).toUpperCase() + since.slice(1)}.
            </dd>
          )}
        </div>
      </dl>
    </Panel>
  )
}

function MachineCard({ server, loading }) {
  const host = server?.host
  return (
    <Panel title="Machine" loading={loading}>
      <PanelBody>
        <dl>
          <Metric
            label="Started"
            value={when(host?.booted_at)}
            caption="Central time"
            loading={loading}
          />
          <Metric label="Hardware" value={host?.model || '—'} loading={loading} />
          <Metric label="System" value={host?.os || '—'} loading={loading} />
          <Metric label="Kernel" value={host?.kernel || '—'} loading={loading} />
        </dl>
      </PanelBody>
    </Panel>
  )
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
  const remembered = recalledRows(ROWS_KEY, 12, ROW_HEIGHT.serverRoutine)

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

  // With no reading, show only the error: the tiles would state findings the feed never gave.
  if (error && !server) return <SectionNotice>{error}</SectionNotice>

  return (
    <ConsolePage
      areas={
        error || stale
          ? ['note note', 'figures figures', 'routines side']
          : ['figures figures', 'routines side']
      }
      cols="minmax(0,1fr) 20rem"
      rows={error || stale ? 'auto auto minmax(0,1fr)' : 'auto minmax(0,1fr)'}
    >
      {(error || stale) && (
        <Area area="note">
          <ConsoleError>
            {error ||
              `This reading is ${ago(server.updated_at, now)} and the server has not sent a newer one. Everything below describes the machine as it was then.`}
          </ConsoleError>
        </Area>
      )}

      <Area area="figures">
        <m.div {...fadeInUp} className="console-stats" aria-busy={loading}>
          <StatCard
            label="Sunday Server"
            value={loading ? '—' : overall.label}
            caption={
              loading
                ? 'the machine overall'
                : why || (fetchedAt ? `read ${ago(fetchedAt, now)}` : 'the machine overall')
            }
            loading={loading}
            tone={loading || stale ? 'plain' : overall.card}
          />
          <StatCard
            label="Routines"
            value={loading ? '—' : `${routines.length - stopped - behind}/${routines.length}`}
            caption="running as they should"
            loading={loading}
            tone={loading || stopped ? 'danger' : behind ? 'warn' : 'plain'}
          />
          <StatCard
            label="Up for"
            value={uptimeSince(host?.booted_at, now)}
            caption={
              host?.booted_at
                ? `since ${when(host.booted_at)}`
                : loading
                  ? 'since it started'
                  : 'start time not reported'
            }
            loading={loading}
          />
          <StatCard
            label="Temperature"
            value={temperature === null || temperature === undefined ? '—' : `${temperature}°C`}
            caption="on the board"
            loading={loading}
          />
        </m.div>
      </Area>

      <RoutineTable routines={routines} loading={loading} now={now} placeholder={remembered} />

      <Area area="side" className="overflow-y-auto [&>*]:flex-shrink-0">
        <CapacityCard server={server} loading={loading} />
        <MachineCard server={server} loading={loading} />
      </Area>
    </ConsolePage>
  )
}
