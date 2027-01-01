import { useEffect, useMemo, useRef, useState } from 'react'
import { Area } from '../../../components/console/Area'
import { Badge } from '../../../components/console/Badge'
import { ConsolePage } from '../../../components/console/ConsolePage'
import { Panel } from '../../../components/console/Panel'
import { PanelBody } from '../../../components/console/PanelBody'
import { PanelFoot } from '../../../components/console/PanelFoot'
import { SkeletonBar } from '../../../components/console/SkeletonBar'
import { StatCard } from '../../../components/console/StatCard'
import { ROW_HEIGHT } from '../../../constants/console/ConsoleTokenConstants'
import { recalledRows, rememberRows } from '../../../services/console/RowMemoryService'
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

const REMEMBERED = {
  sites: 'taylorurl_status_sites',
  open: 'taylorurl_status_open',
}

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

// Sized from the last visit so the card does not jump when the rows land.
function PlaceholderRows({ rows, height, lastHeight }) {
  return Array.from({ length: rows }).map((_, row) => (
    <li key={row} style={{ height: row === rows - 1 ? lastHeight : height }} aria-hidden="true">
      <SkeletonBar className="w-full max-w-[11rem]" height="h-4" />
      <SkeletonBar className="mt-2.5 w-full max-w-[28rem]" height="h-4" />
    </li>
  ))
}

function Quiet({ children }) {
  return <li className="console-none">{children}</li>
}

function OpenIssue({ incident, now }) {
  const state = INCIDENT_STATE[incident.status] || INCIDENT_STATE.investigating
  const latest = incident.updates?.length > 1 ? incident.updates[incident.updates.length - 1] : null
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate font-semibold">{incident.site}</p>
        <Badge tone={state.tone}>{state.label}</Badge>
      </div>
      <p className="mt-1 text-[15px] font-medium">{incident.title}</p>
      <p className="mt-0.5 text-[15px] text-paper-soft">{incident.summary}</p>
      <p className="text-paper-faint mt-1.5 text-[14px]">
        {formatWhen(incident.opened_at)} · {ago(new Date(incident.opened_at), now)}
      </p>
      {latest && (
        <p className="text-paper-faint mt-0.5 text-[14px]">
          {formatWhen(latest.at)} · {latest.text}
        </p>
      )}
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
  const siteBody = useRef(null)
  const openBody = useRef(null)
  const siteSkeleton = recalledRows(REMEMBERED.sites, 15, ROW_HEIGHT.statusSite)
  const openSkeleton = recalledRows(REMEMBERED.open, 1, ROW_HEIGHT.statusIssue)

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
  const boardFigures = useMemo(() => {
    const down = Math.max(0, sites.length - upCount)
    const outages = data?.outages_30d ?? 0
    const since = measured.startsWith('watched since') ? measured.replace('watched ', '') : null
    const over = since || `last ${span}`

    const answering = state
      ? {
          key: 'up',
          label: 'Status',
          value: feedDown ? '—' : state.label,
          tone: feedDown ? 'plain' : watched.status === 'outage' ? 'danger' : 'good',
        }
      : {
          key: 'up',
          label: 'Sites up',
          value: feedDown ? '—' : `${upCount}/${sites.length}`,
          tone: feedDown || !down ? 'plain' : 'danger',
        }

    return [
      answering,
      {
        key: 'issues',
        label: 'Open issues',
        value: feedDown ? '—' : String(openIncidents.length),
        tone: !feedDown && openIncidents.length ? 'warn' : 'plain',
      },
      {
        key: 'uptime',
        label: `Uptime, ${over}`,
        value: averageUptime === null ? '—' : `${averageUptime.toFixed(2)}%`,
      },
      watched
        ? {
            key: 'reported',
            label: `Issues reported, last ${span}`,
            value: data ? String(incidents.length) : '—',
            tone: incidents.length ? 'warn' : 'plain',
          }
        : {
            key: 'outages',
            label: `Outages, ${over}`,
            value: data ? String(outages) : '—',
            tone: outages ? 'danger' : 'plain',
          },
    ]
  }, [
    averageUptime,
    data,
    feedDown,
    incidents.length,
    measured,
    openIncidents,
    sites,
    span,
    state,
    upCount,
    watched,
  ])

  useEffect(() => {
    if (loading) return
    rememberRows(REMEMBERED.sites, siteBody.current)
    rememberRows(REMEMBERED.open, openBody.current)
  }, [loading, data])

  if (unwatched) {
    return (
      <ConsolePage rows="auto">
        <Panel title="Not watched">
          <p className="console-none">
            The uptime monitor does not check this site, so there is nothing to report on it here.
            Its traffic is in every other section.
          </p>
        </Panel>
      </ConsolePage>
    )
  }

  return (
    <ConsolePage
      areas={['figures figures', 'sites issues']}
      cols="minmax(0,2fr) minmax(22rem,1fr)"
      rows="auto minmax(0,1fr)"
      min="34rem"
    >
      <Area area="figures" spaced>
        <div className="console-stats" style={{ '--cols': 4 }} aria-busy={loading || undefined}>
          {boardFigures.map(({ key, ...figure }) => (
            <StatCard key={key} {...figure} loading={loading} />
          ))}
        </div>
      </Area>

      <Panel
        area="sites"
        title="Sites"
        aside={loading || feedDown ? '' : `${sites.length} monitored · ${measured}`}
      >
        <PanelBody>
          <ul ref={siteBody} className="console-rows">
            {loading ? (
              <PlaceholderRows
                rows={siteSkeleton.rows}
                height={siteSkeleton.height}
                lastHeight={siteSkeleton.lastHeight}
              />
            ) : sites.length ? (
              sites.map(site => {
                const state = SITE_STATE[site.status] || SITE_STATE.operational
                const hosts = (site.domains?.length ? site.domains : [site.domain]).map(
                  displayDomain
                )
                return (
                  <li key={site.id}>
                    <div className="flex items-center gap-3">
                      {/* The icon set is keyed by domain, not by site name. */}
                      <SiteIcon host={apexOf(site)} name={site.name} />
                      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
                        <span className="truncate font-semibold sm:max-w-[65%] sm:flex-shrink-0">
                          {site.name}
                        </span>
                        <span
                          className="truncate text-[14px] text-paper-soft"
                          title={hosts.join(', ')}
                        >
                          {hosts.join(' · ')}
                        </span>
                      </span>
                      <span className="shrink-0 text-[15px] text-paper-soft">
                        {site.uptime_30d?.toFixed(2)}%
                      </span>
                      <span className="w-[4.25rem] shrink-0">
                        <Badge tone={state.tone}>{state.label}</Badge>
                      </span>
                    </div>
                    <div className="mt-2 sm:pl-[34px]">
                      <UptimeStrip days={site.days} />
                    </div>
                  </li>
                )
              })
            ) : (
              <Quiet>The status feed is not answering. This page keeps retrying on its own.</Quiet>
            )}
          </ul>
        </PanelBody>
      </Panel>

      <Panel
        area="issues"
        title="Open issues"
        aside={loading || feedDown ? '' : `${openIncidents.length} open`}
      >
        <PanelBody>
          <ul ref={openBody} className="console-rows">
            {loading ? (
              <PlaceholderRows
                rows={openSkeleton.rows}
                height={openSkeleton.height}
                lastHeight={openSkeleton.lastHeight}
              />
            ) : feedDown ? (
              <Quiet>Waiting on the status feed to come back.</Quiet>
            ) : openIncidents.length ? (
              visibleOpenIncidents.map(incident => (
                <OpenIssue key={incident.id} incident={incident} now={now} />
              ))
            ) : (
              <Quiet>Nothing open. New reports show up here as they come in.</Quiet>
            )}
          </ul>
        </PanelBody>
        {(hiddenOpenCount > 0 || showAllOpen) && (
          <PanelFoot>
            <button
              className="console-quiet"
              type="button"
              onClick={() => setShowAllOpen(open => !open)}
              aria-expanded={showAllOpen}
            >
              {showAllOpen ? 'Show Fewer' : `Show ${hiddenOpenCount} More`}
            </button>
          </PanelFoot>
        )}
      </Panel>
    </ConsolePage>
  )
}
