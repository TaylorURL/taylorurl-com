import { useEffect, useMemo, useRef, useState } from 'react'
import { Area } from '../../../components/console/Area'
import { ConsolePage } from '../../../components/console/ConsolePage'
import { ROW_HEIGHT } from '../../../constants/console/ConsoleTokenConstants'
import { recalledRows, rememberRows } from '../../../utils/console/RowMemoryUtility'
import { bareDomain, displayDomain } from '@utils/domains/DomainUtility'
import { ago, useNow } from '@hooks/console/useNow'
import { SiteIcon } from '../../../components/console/SiteIcon'
import { clockIn, ZONE } from '@lib/utils/time/ZoneUtility.js'

// Console type sizes, kept apart from the public site's larger TYPE scale.
const TYPE = {
  h3: 'text-[18px] font-medium leading-[1.35] tracking-[-0.012em] text-ink sm:text-[19px]',
  body: 'text-[16px] leading-[1.65] text-ink-soft',
  small: 'text-[14px] leading-[1.5] text-ink-mute',
  figure: 'text-[24px] font-semibold leading-none tracking-[-0.02em] text-ink',
}

// Renders only inside the console, so colours use console tokens to follow its light and dark palettes.

const CARD = 'rounded-[16px] bg-paper'

/** The host a site's mark is filed under: the first domain it answers on. */
function apexOf(site) {
  return bareDomain(site.domains?.length ? site.domains[0] : site.domain)
}

const SITE_STATE = {
  operational: {
    label: 'Up',
    dot: 'bg-[color:var(--good-fill)]',
    ink: 'text-[color:var(--good)]',
  },
  degraded: {
    label: 'Issue',
    dot: 'bg-[color:var(--warn-fill)]',
    ink: 'text-[color:var(--warn)]',
  },
  outage: {
    label: 'Down',
    dot: 'bg-[color:var(--danger-fill)]',
    ink: 'text-[color:var(--danger)]',
  },
}

const FIGURE_INK = {
  plain: '',
  good: 'text-[color:var(--good)]',
  warn: 'text-[color:var(--warn)]',
  danger: 'text-[color:var(--danger)]',
}

// Investigating and fixing share a tone on purpose; the word tells them apart.
const INCIDENT_STATE = {
  investigating: { label: 'Investigating', tone: 'warn' },
  identified: { label: 'Fix in progress', tone: 'warn' },
  resolved: { label: 'Resolved', tone: 'good' },
}

const CHIP_TONE = {
  warn: 'bg-[color:color-mix(in_srgb,var(--warn-fill)_16%,transparent)] text-[color:var(--warn)]',
  good: 'bg-[color:color-mix(in_srgb,var(--good-fill)_16%,transparent)] text-[color:var(--good)]',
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
  const uptime = day.uptime
  if (uptime >= 99.9) return 'bg-[color:var(--good-fill)]'
  if (uptime >= 95) return 'bg-[color:var(--warn-fill)]'
  return 'bg-[color:var(--danger-fill)]'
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
function UptimeStrip({ days, className = '' }) {
  const shown = stripDays(days)
  if (!shown.length) return null
  return (
    <div
      className={`flex h-4 w-fit max-w-full items-stretch justify-end gap-[2px] overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {shown.map(day => (
        <span
          key={day.date}
          title={`${formatDay(day.date)}: ${(day.uptime ?? 100).toFixed(2)}%`}
          className={`inline-block w-[5px] flex-none rounded-[2px] ${dayTone(day)}`}
        />
      ))}
    </div>
  )
}

function Placeholder({ className = '' }) {
  return (
    <span
      className={`block rounded-[6px] bg-[color:var(--wash-paper-strong)] ${className}`}
      aria-hidden="true"
    />
  )
}

// Sized from the last visit so the card does not jump when the rows land.
function PlaceholderRows({ rows, height, lastHeight, lines = 2 }) {
  return Array.from({ length: rows }).map((_, row) => (
    <li
      key={row}
      className="px-3 py-3"
      style={{ height: row === rows - 1 ? lastHeight : height }}
      aria-hidden="true"
    >
      <Placeholder className="h-4 w-full max-w-[11rem]" />
      {lines > 1 && <Placeholder className="mt-2.5 h-4 w-full" />}
    </li>
  ))
}

function StatusChip({ status }) {
  const cfg = INCIDENT_STATE[status] || INCIDENT_STATE.investigating
  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium leading-none ${CHIP_TONE[cfg.tone]}`}
    >
      {cfg.label}
    </span>
  )
}

function Quiet({ children }) {
  return <li className={`${TYPE.small} px-3 py-10 text-center`}>{children}</li>
}

// At desk width the page is screen height, so the card body scrolls inside the card.
function Card({ area, title, aside, className = '', children, foot }) {
  return (
    <section
      aria-label={title}
      className={`${CARD} flex min-h-0 flex-col ${className}`}
      style={area ? { '--area': area } : undefined}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pb-2 pt-5 sm:px-6">
        <h2 className={TYPE.h3}>{title}</h2>
        {aside && <p className={TYPE.small}>{aside}</p>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 sm:px-3">{children}</div>
      {foot}
    </section>
  )
}

function FigurePanel({ figures, loading }) {
  return (
    <dl
      className={`${CARD} grid grid-cols-2 gap-x-6 gap-y-6 px-6 py-6 sm:px-8 lg:grid-cols-4`}
      aria-busy={loading || undefined}
    >
      {figures.map(({ key, label, value, tone = 'plain' }) => (
        <div key={key} className="min-w-0">
          <dt className="sr-only">{label}</dt>
          <dd>
            {loading ? (
              <Placeholder className="h-6 w-16" />
            ) : (
              <span
                className={`${tone === 'plain' ? TYPE.figure : `${TYPE.figure.replace(/\btext-ink\b/, '')} ${FIGURE_INK[tone]}`} block`}
              >
                {value}
              </span>
            )}
            <span className={`${TYPE.small} mt-2 block`}>{label}</span>
          </dd>
        </div>
      ))}
    </dl>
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
        <Card title="Not watched">
          <p className={`${TYPE.body} px-3 pb-6 pt-2`}>
            The uptime monitor does not check this site, so there is nothing to report on it here.
            Its traffic is in every other section.
          </p>
        </Card>
      </ConsolePage>
    )
  }

  return (
    <ConsolePage
      areas={['figures figures', 'sites issues']}
      cols="minmax(0,2fr) minmax(24rem,1fr)"
      rows="auto minmax(0,1fr)"
    >
      <Area area="figures">
        <FigurePanel figures={boardFigures} loading={loading} />
      </Area>

      <Card
        area="sites"
        title="Sites"
        aside={loading || feedDown ? '' : `${sites.length} monitored · ${measured}`}
      >
        <ul ref={siteBody}>
          {loading ? (
            <PlaceholderRows
              rows={siteSkeleton.rows}
              height={siteSkeleton.height}
              lastHeight={siteSkeleton.lastHeight}
            />
          ) : sites.length ? (
            sites.map(site => {
              const cfg = SITE_STATE[site.status] || SITE_STATE.operational
              const hosts = (site.domains?.length ? site.domains : [site.domain]).map(displayDomain)
              return (
                <li
                  key={site.id}
                  className="rounded-[12px] px-3 py-3 transition-colors duration-150 hover:bg-[color:var(--wash-paper)]"
                >
                  <div className="flex items-center gap-3 text-[15px]">
                    {/* The icon set is keyed by domain, not by site name. */}
                    <SiteIcon host={apexOf(site)} name={site.name} className="!shadow-none" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2.5">
                      <span className="truncate font-medium text-ink">{site.name}</span>
                      <span className="truncate text-[13px] text-ink-mute" title={hosts.join(', ')}>
                        {hosts.join(' · ')}
                      </span>
                    </span>
                    <span className="hidden shrink-0 whitespace-nowrap text-[13px] text-ink-mute sm:inline">
                      {site.uptime_30d?.toFixed(2)}%
                    </span>
                    <span
                      className={`flex w-[4.25rem] shrink-0 items-center justify-end gap-2 text-[14px] font-medium ${cfg.ink}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-2 w-2 shrink-0 rounded-full ${cfg.dot}`}
                      />
                      {cfg.label}
                    </span>
                  </div>
                  <div className="mt-2.5 pl-[34px]">
                    <UptimeStrip days={site.days} />
                  </div>
                </li>
              )
            })
          ) : (
            <Quiet>The status feed is not answering. This page keeps retrying on its own.</Quiet>
          )}
        </ul>
      </Card>

      <Card
        area="issues"
        title="Open issues"
        aside={loading || feedDown ? '' : `${openIncidents.length} open`}
        foot={
          hiddenOpenCount > 0 || showAllOpen ? (
            <div className="px-5 pb-5 sm:px-6">
              <button
                className="min-h-[44px] cursor-pointer touch-manipulation text-[15px] font-medium text-[color:var(--accent)] transition-colors duration-150 hover:text-ink"
                type="button"
                onClick={() => setShowAllOpen(open => !open)}
                aria-expanded={showAllOpen}
              >
                {showAllOpen ? 'Show Fewer' : `Show ${hiddenOpenCount} More`}
              </button>
            </div>
          ) : null
        }
      >
        <ul ref={openBody}>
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
              <li key={incident.id} className="rounded-[12px] px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate text-[15px] font-medium text-ink">
                    {incident.site}
                  </p>
                  <StatusChip status={incident.status} />
                </div>
                <p className="mt-1 text-[14px] text-ink">{incident.title}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{incident.summary}</p>
                <p className={`${TYPE.small} mt-1.5`}>
                  {formatWhen(incident.opened_at)} · {ago(new Date(incident.opened_at), now)}
                </p>
                {incident.updates?.length > 1 && (
                  <p className={`${TYPE.small} mt-1`}>
                    {formatWhen(incident.updates[incident.updates.length - 1].at)} ·{' '}
                    {incident.updates[incident.updates.length - 1].text}
                  </p>
                )}
              </li>
            ))
          ) : (
            <Quiet>Nothing open. New reports show up here as they come in.</Quiet>
          )}
        </ul>
      </Card>
    </ConsolePage>
  )
}
