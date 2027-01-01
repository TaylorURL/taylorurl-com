import { useMemo, useState } from 'react'
import { Badge } from '../../../components/console/Badge'
import { BigFigure } from '../../../components/console/BigFigure'
import { ConsolePage } from '../../../components/console/ConsolePage'
import { Panel } from '../../../components/console/Panel'
import { SkeletonBar } from '../../../components/console/SkeletonBar'
import { SkeletonRows } from '../../../components/console/SkeletonRows'
import { Track } from '../../../components/console/Track'
import { bareDomain, displayDomain } from '@utils/domains/DomainUtility'
import { useNow } from '@hooks/console/useNow'
import { ago } from '@utils/console/ElapsedUtility'
import { SiteIcon } from '../../../components/console/SiteIcon'
import { clockIn, ZONE } from '@lib/utils/time/ZoneUtility.js'

/** The host a site's mark is filed under: the first domain it answers on. */
function apexOf(site) {
  return bareDomain(site.domains?.length ? site.domains[0] : site.domain)
}

const SITE_STATE = {
  operational: { label: 'Up', tone: 'good' },
  degraded: { label: 'Issue', tone: 'warn' },
  outage: { label: 'Down', tone: 'bad' },
}

// Investigating and fixing share a tone on purpose; the word tells them apart.
const INCIDENT_STATE = {
  investigating: { label: 'Investigating', tone: 'warn' },
  identified: { label: 'Fix in progress', tone: 'warn' },
  resolved: { label: 'Resolved', tone: 'good' },
}

const OPEN_ISSUES_SHOWN = 5

// Times show in the studio's Texas zone, not the visitor's.
function formatClock(date) {
  if (!date) return ''
  const at = clockIn(date)
  if (!at) return ''
  const hour = at.hour % 12 || 12
  const minute = at.minute.toString().padStart(2, '0')
  return `${hour}:${minute} ${at.hour >= 12 ? 'PM' : 'AM'}`
}

function formatDay(value) {
  const date = value instanceof Date ? value : new Date(value)
  return date.toLocaleDateString('en-US', { timeZone: ZONE, month: 'short', day: 'numeric' })
}

function formatWhen(value) {
  const date = new Date(value)
  return `${formatDay(date)} ${formatClock(date)}`
}

function dayTone(day) {
  if (day.uptime >= 99.9) return 'good'
  return day.uptime >= 95 ? 'warn' : 'bad'
}

function measuredLabel(measuredSince, windowDays) {
  if (!measuredSince) return `${windowDays}-day history`
  const started = new Date(measuredSince)
  const days = (Date.now() - started) / 86400000
  return days >= windowDays ? `${windowDays}-day history` : `watched since ${formatDay(started)}`
}

// Carries its unit because it is dropped straight into a sentence: "fixed in 30 days".
function windowSpan(windowDays) {
  const days = Math.max(1, windowDays)
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

// Most days the strip draws; not the same as the window the figures cover.
const STRIP_DAYS = 90

// Only measured days, so a new site draws no leading blanks.
function stripDays(days) {
  return (days || []).filter(day => day.measured !== false).slice(-STRIP_DAYS)
}

// Pinned to the right edge so a narrow phone keeps the most recent days.
function UptimeStrip({ days }) {
  const shown = stripDays(days)
  if (!shown.length) return null
  return (
    <div className="console-uptime" aria-hidden="true">
      {shown.map(day => (
        <span
          key={day.date}
          title={`${formatDay(day.date)}: ${(day.uptime ?? 100).toFixed(2)}%`}
          data-tone={dayTone(day)}
        />
      ))}
    </div>
  )
}

function OpenIssue({ incident, now }) {
  const state = INCIDENT_STATE[incident.status] || INCIDENT_STATE.investigating
  const latest = incident.updates?.length > 1 ? incident.updates[incident.updates.length - 1] : null
  return (
    <li className="console-row !px-5 !py-4 [--row:minmax(0,1fr)_auto]">
      <b>{incident.site}</b>
      <Badge tone={state.tone}>{state.label}</Badge>
      <div className="col-span-2 text-[17px]">
        <p className="font-semibold">{incident.title}</p>
        <p className="text-paper-soft">{incident.summary}</p>
        {latest && (
          <p className="mt-2">
            {latest.text} <span className="text-paper-soft">{formatWhen(latest.at)}</span>
          </p>
        )}
        <p className="mt-2 text-[15px] text-paper-soft">
          Opened {formatWhen(incident.opened_at)}, {ago(new Date(incident.opened_at), now)}
        </p>
      </div>
    </li>
  )
}

function SiteRow({ site }) {
  const state = SITE_STATE[site.status] || SITE_STATE.operational
  const hosts = (site.domains?.length ? site.domains : [site.domain]).map(displayDomain).join(', ')
  return (
    <li className="console-row tabular-nums [--row:50px_minmax(0,1fr)_auto] lg:[--row:50px_minmax(0,1fr)_minmax(0,1.5fr)_84px_76px]">
      <SiteIcon host={apexOf(site)} name={site.name} className="is-large" />
      <span>
        <b title={site.name}>{site.name}</b>
        <small title={hosts}>{hosts}</small>
      </span>
      <span className="col-span-3 row-start-2 pl-2.5 lg:col-span-1 lg:row-start-auto lg:pl-0">
        <UptimeStrip days={site.days} />
      </span>
      <span className="is-end hidden font-semibold lg:block">
        {site.uptime_30d === undefined || site.uptime_30d === null
          ? '—'
          : `${site.uptime_30d.toFixed(2)}%`}
      </span>
      <span className="grid justify-items-end gap-1">
        <Badge tone={state.tone}>{state.label}</Badge>
        {site.uptime_30d !== undefined && site.uptime_30d !== null && (
          <span className="text-[15px] lg:hidden">{site.uptime_30d.toFixed(2)}%</span>
        )}
      </span>
    </li>
  )
}

/**
 * The status board; public, same for signed-in and signed-out readers.
 * @param {{data: object|null, error: Error|null, loading: boolean}} feed useStatusFeed result, read by the caller so one mount polls once
 * @param {string|null} [scope] bare host of the site in scope, or null for every site
 */
export function StatusBoard({ feed, scope }) {
  const { data, error, loading } = feed
  const now = useNow(10_000)
  const [showAllOpen, setShowAllOpen] = useState(false)
  const watched = useMemo(
    () =>
      scope
        ? (data?.sites || []).find(row =>
            [row.domain, ...(row.domains || [])].some(host => bareDomain(host) === scope)
          ) || null
        : null,
    [data, scope]
  )
  // The monitor names sites in incidents by free text, so match on every name, normalised.
  const aliases = useMemo(() => {
    if (!watched) return null
    const names = new Set()
    for (const value of [watched.name, watched.domain, ...(watched.domains || [])]) {
      if (!value) continue
      names.add(String(value).trim().toLowerCase())
      names.add(bareDomain(value))
    }
    return names
  }, [watched])

  const sites = useMemo(
    () => (scope ? (watched ? [watched] : []) : data?.sites || []),
    [scope, watched, data]
  )
  const incidents = useMemo(() => {
    const all = data?.incidents || []
    if (!aliases) return all
    return all.filter(
      entry =>
        aliases.has(
          String(entry.site || '')
            .trim()
            .toLowerCase()
        ) || aliases.has(bareDomain(entry.site))
    )
  }, [data, aliases])
  const openIncidents = useMemo(() => incidents.filter(i => i.status !== 'resolved'), [incidents])
  const visibleOpenIncidents = showAllOpen
    ? openIncidents
    : openIncidents.slice(0, OPEN_ISSUES_SHOWN)
  const hiddenOpenCount = openIncidents.length - visibleOpenIncidents.length
  // Counts sites that answer, open issue or not.
  const upCount = sites.filter(s => s.status !== 'outage').length
  const averageUptime = sites.length
    ? sites.reduce((sum, s) => sum + (s.uptime_30d ?? 100), 0) / sites.length
    : null
  const windowDays = data?.window_days || 30
  const span = windowSpan(windowDays)
  const feedDown = error && !data
  const state = watched ? SITE_STATE[watched.status] || SITE_STATE.operational : null
  const measured = measuredLabel(data?.measured_since, windowDays)
  // A site the monitor does not watch is not down, so no empty board is drawn for it.
  const unwatched = Boolean(scope) && !watched && !loading && Boolean(data)

  // A history shorter than the window says when it started instead of claiming the full window.
  const since = measured.startsWith('watched since') ? measured.replace('watched ', '') : null
  const over = since || `last ${span}`
  const down = Math.max(0, sites.length - upCount)
  const outages = data?.outages_30d ?? 0
  const openCount = openIncidents.length

  if (unwatched) {
    return (
      <ConsolePage>
        <Panel title="Not Watched" color="blue">
          <p className="max-w-[40rem] text-[18px]">
            The uptime monitor does not check this site, so there is nothing to report on it here.
            Its traffic is in every other section.
          </p>
        </Panel>
      </ConsolePage>
    )
  }

  if (feedDown) {
    return (
      <ConsolePage>
        <Panel title="The Status Feed Is Not Answering" color="yellow">
          <p className="max-w-[40rem] text-[18px]">
            Nothing is known about the sites until it does. This page keeps retrying on its own.
          </p>
        </Panel>
      </ConsolePage>
    )
  }

  return (
    <>
      <ConsolePage>
        <Panel
          color={down ? 'red' : 'green'}
          span={4}
          title={state ? 'Right now' : 'Sites up'}
          busy={loading}
        >
          <div className="mt-4">
            <BigFigure value={state ? state.label : upCount} size="xl" loading={loading} />
          </div>
          <p className="mb-5 mt-5 text-[19px] font-semibold">
            {loading ? (
              <SkeletonBar className="w-40" />
            ) : state ? (
              displayDomain(watched.domains?.[0] || watched.domain)
            ) : down ? (
              `of ${sites.length}, ${down} ${down === 1 ? 'is' : 'are'} down`
            ) : (
              `of ${sites.length}, every one is answering`
            )}
          </p>
          <Track share={sites.length ? (upCount / sites.length) * 100 : 0} />
        </Panel>

        <Panel color="blue" span={5} title={`Uptime, ${over}`} busy={loading}>
          <div className="mt-4">
            <BigFigure
              value={averageUptime === null ? '—' : `${averageUptime.toFixed(2)}%`}
              loading={loading}
            />
          </div>
          <p className="console-card-foot">
            {loading ? (
              <SkeletonBar className="w-56" />
            ) : watched ? (
              `${incidents.length} ${incidents.length === 1 ? 'issue' : 'issues'} reported in the last ${span}`
            ) : (
              `${outages} ${outages === 1 ? 'outage' : 'outages'} across every site`
            )}
          </p>
        </Panel>

        <Panel color={openCount ? 'yellow' : undefined} span={3} title="Open issues" busy={loading}>
          <div className="mt-4">
            <BigFigure value={openCount} loading={loading} />
          </div>
          <p className="console-card-foot">
            {loading ? (
              <SkeletonBar className="w-32" />
            ) : openCount ? (
              'Being worked on'
            ) : (
              'New reports show up here as they come in'
            )}
          </p>
        </Panel>

        {openCount > 0 && (
          <Panel title="What is open" color="yellow">
            <ul className="console-rows">
              {visibleOpenIncidents.map(incident => (
                <OpenIssue key={incident.id} incident={incident} now={now} />
              ))}
            </ul>
            {(hiddenOpenCount > 0 || showAllOpen) && openCount > OPEN_ISSUES_SHOWN && (
              <div className="console-actions">
                <button
                  className="console-dark"
                  type="button"
                  onClick={() => setShowAllOpen(open => !open)}
                  aria-expanded={showAllOpen}
                >
                  {showAllOpen ? 'Show Fewer' : `Show ${hiddenOpenCount} More`}
                </button>
              </div>
            )}
          </Panel>
        )}
      </ConsolePage>

      {loading ? (
        <SkeletonRows rows={8} />
      ) : (
        <div>
          <p className="px-2 pb-2 text-[15px] text-paper-soft">
            Each bar is one day, the newest on the right.
          </p>
          <ul className="console-rows">
            {sites.map(site => (
              <SiteRow key={site.id} site={site} />
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
