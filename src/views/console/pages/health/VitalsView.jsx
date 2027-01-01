import { useEffect, useMemo, useRef, useState } from 'react'
import { Gauge, Smartphone, Monitor } from 'lucide-react'
import { useSession } from '@hooks/sessions/useSession'
import { useConsole } from '@hooks/console/useConsole'
import { useSpeedFeed } from '@hooks/console/useSpeedFeed'
import { displayDomain } from '@utils/domains/DomainUtility'
import { Area } from '../../../../components/console/Area'
import { Badge } from '../../../../components/console/Badge'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { EmptyRow } from '../../../../components/console/EmptyRow'
import { Panel } from '../../../../components/console/Panel'
import { PanelBody } from '../../../../components/console/PanelBody'
import { PanelFoot } from '../../../../components/console/PanelFoot'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import {
  CELL_TIGHT,
  MONO_LABEL,
  QUIET,
  ROW_HEIGHT,
  TH_TIGHT,
} from '../../../../constants/console/ConsoleTokenConstants'
import { recalledRows, rememberRows } from '../../../../services/console/RowMemoryService'
import { SiteIcon } from '../../../../components/console/SiteIcon'

const STRATEGIES = [
  {
    key: 'mobile',
    label: 'Mobile',
    Icon: Smartphone,
    conditions: 'A phone on a slow connection',
  },
  {
    key: 'desktop',
    label: 'Desktop',
    Icon: Monitor,
    conditions: 'A computer on a fast connection',
  },
]

// Every column but the site name has a width, so the name takes the leftover room.
const CATEGORIES = [
  { key: 'performance', label: 'Performance', width: 'w-[6.5rem]' },
  { key: 'accessibility', label: 'Accessibility', width: 'w-[6.75rem]' },
  { key: 'best_practices', label: 'Best Practices', width: 'w-[7rem]' },
  { key: 'seo', label: 'SEO', width: 'w-[4rem]' },
]

const METRICS = [
  { key: 'lcp_ms', label: 'Largest Contentful Paint', unit: 'seconds' },
  { key: 'fcp_ms', label: 'First Contentful Paint', unit: 'seconds' },
  { key: 'tbt_ms', label: 'Total Blocking Time', unit: 'ms' },
  { key: 'si_ms', label: 'Speed Index', unit: 'seconds' },
  { key: 'cls', label: 'Cumulative Layout Shift', unit: 'raw' },
]

// Lighthouse's own bands and names, so they match a PageSpeed report.
const BANDS = [
  { range: '90 to 100', tone: 'good', label: 'Good' },
  { range: '50 to 89', tone: 'warn', label: 'Needs Improvement' },
  { range: '0 to 49', tone: 'bad', label: 'Poor' },
]

const ROWS_KEY = 'taylorurl_console_vitals_rows'
const READING_KEY = 'taylorurl_console_vitals_reading_rows'

// Must match each table head's column order so placeholder rows line up.
const ESTATE_CELLS = [CELL_TIGHT, CELL_TIGHT, CELL_TIGHT, CELL_TIGHT, CELL_TIGHT, 'px-3', 'px-3']
const READING_CELLS = [CELL_TIGHT, CELL_TIGHT, CELL_TIGHT]

function band(value) {
  if (value === null || value === undefined) return 'plain'
  if (value >= 90) return 'good'
  if (value >= 50) return 'warn'
  return 'bad'
}

function Score({ value }) {
  if (value === null || value === undefined) {
    return <span className="text-paper-faint inline-block w-7 text-center">—</span>
  }
  return <Badge tone={band(value)}>{value}</Badge>
}

function metric(value, unit) {
  if (value === null || value === undefined) return '—'
  if (unit === 'seconds') return `${(value / 1000).toFixed(1)}s`
  if (unit === 'ms') return `${Math.round(value)}ms`
  return Number(value).toFixed(3)
}

function since(stamp) {
  if (!stamp) return 'not measured yet'
  const minutes = Math.round((Date.now() - new Date(stamp).getTime()) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function latestOf(readings) {
  const stamps = STRATEGIES.map(strategy => readings?.[strategy.key]?.fetched_at).filter(Boolean)
  if (!stamps.length) return null
  return stamps.reduce((held, stamp) => (new Date(stamp) > new Date(held) ? stamp : held))
}

// Finger height on a phone; shorter at the desk so more rows fit.
function MeasureButton({ onClick, busy, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`${QUIET} h-11 lg:h-8 lg:min-h-0`}
    >
      <Gauge className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
      {busy ? 'Measuring' : label}
    </button>
  )
}

function DeviceSwitch({ device, onPick }) {
  return (
    <span className="console-segmented" role="group" aria-label="Device">
      {STRATEGIES.map(strategy => (
        <button
          key={strategy.key}
          type="button"
          onClick={() => onPick(strategy.key)}
          aria-pressed={device === strategy.key}
          className="inline-flex items-center gap-1.5"
        >
          <strategy.Icon className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          {strategy.label}
        </button>
      ))}
    </span>
  )
}

function BandKey() {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {BANDS.map(entry => (
        <li key={entry.range} className="flex items-center gap-1.5">
          <Badge tone={entry.tone}>{entry.label}</Badge>
          <span className="text-paper-faint font-mono text-[11px] tabular-nums">{entry.range}</span>
        </li>
      ))}
    </ul>
  )
}

// One device at a time: eight scores beside a name and a time is wider than the card.
function EstateTable({ title, sites, loading, measuring, measure, device, onDevice, placeholder }) {
  const chosen = STRATEGIES.find(strategy => strategy.key === device)
  const body = useRef(null)

  useEffect(() => {
    if (!loading) rememberRows(ROWS_KEY, body.current)
  }, [loading, sites.length])

  return (
    <Panel title={title} aside={chosen.conditions} busy={loading} area="reading">
      <PanelBody className="overflow-x-auto">
        {/* Too wide for a phone, so the table scrolls inside its card and the site column
            stays pinned: without it, a scrolled row is numbers with no name. */}
        <table
          className="console-table console-table-stick min-w-[47rem] text-[13px]"
          aria-busy={loading}
        >
          <thead>
            <tr>
              <th scope="col" className={TH_TIGHT}>
                Site
              </th>
              {CATEGORIES.map(category => (
                <th key={category.key} scope="col" className={`${TH_TIGHT} ${category.width}`}>
                  {category.label}
                </th>
              ))}
              <th scope="col" className={`${TH_TIGHT} w-[5.5rem]`}>
                Measured
              </th>
              <th scope="col" className={`${TH_TIGHT} w-[7rem] text-right`}>
                <span className="sr-only">Measure</span>
              </th>
            </tr>
          </thead>
          <tbody ref={body}>
            {loading && (
              <SkeletonRows
                cols={ESTATE_CELLS}
                rows={placeholder.rows}
                height={placeholder.height}
                lastHeight={placeholder.lastHeight}
              />
            )}
            {sites.map(site => {
              const reading = site.readings?.[device]
              return (
                <tr key={site.site_id} className="border-hair-paper border-t">
                  <td className={CELL_TIGHT}>
                    <span className="flex items-center gap-2.5">
                      <SiteIcon host={site.name} name={site.name} />
                      <span
                        className="min-w-0 truncate font-medium"
                        title={displayDomain(site.name)}
                      >
                        {displayDomain(site.name)}
                      </span>
                    </span>
                  </td>
                  {CATEGORIES.map(category => (
                    <td key={category.key} className={CELL_TIGHT}>
                      <Score value={reading?.[category.key]} />
                    </td>
                  ))}
                  <td className={`${MONO_LABEL} text-paper-faint whitespace-nowrap px-3 py-3`}>
                    {reading?.fetched_at ? since(reading.fetched_at) : '—'}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <MeasureButton
                      onClick={() => measure(site.site_id)}
                      busy={measuring === site.site_id}
                      label="Measure"
                    />
                  </td>
                </tr>
              )
            })}
            {!loading && !sites.length && (
              <EmptyRow cols={7}>No sites are linked to this account yet.</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
      <PanelFoot>
        <BandKey />
        <DeviceSwitch device={device} onPick={onDevice} />
      </PanelFoot>
    </Panel>
  )
}

function SiteReading({ name, site, siteId, loading, measuring, measure }) {
  const readings = site?.readings
  const latest = latestOf(readings)
  const busy = measuring === siteId
  const body = useRef(null)
  // The row count is fixed, so only the row height is remembered.
  const placeholder = recalledRows(
    READING_KEY,
    CATEGORIES.length + METRICS.length,
    ROW_HEIGHT.plain
  )

  useEffect(() => {
    if (!loading) rememberRows(READING_KEY, body.current)
  }, [loading, siteId])

  return (
    <Panel
      title={name}
      aside={latest ? `measured ${since(latest)}` : 'not measured yet'}
      loading={loading}
      busy={busy}
      area="reading"
    >
      <PanelBody className="overflow-x-auto">
        <table className="console-table text-[13px] sm:min-w-[30rem]" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className={`${TH_TIGHT} w-[34%]`}>
                <span className="sr-only">Reading</span>
              </th>
              {STRATEGIES.map(strategy => (
                <th key={strategy.key} scope="col" className={`${TH_TIGHT} w-[33%] align-top`}>
                  <span className="flex items-center gap-1.5">
                    <strategy.Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {strategy.label}
                  </span>
                  <span className="mt-0.5 block whitespace-normal text-[11px] font-normal leading-snug">
                    {strategy.conditions}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={body}>
            {loading && (
              <SkeletonRows
                cols={READING_CELLS}
                rows={placeholder.rows}
                height={placeholder.height}
                lastHeight={placeholder.lastHeight}
              />
            )}
            {!loading &&
              CATEGORIES.map(category => (
                <tr key={category.key} className="border-hair-paper border-t">
                  <td className={CELL_TIGHT}>{category.label}</td>
                  {STRATEGIES.map(strategy => (
                    <td key={strategy.key} className={CELL_TIGHT}>
                      <Score value={readings?.[strategy.key]?.[category.key]} />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading &&
              METRICS.map((row, index) => (
                <tr
                  key={row.key}
                  className={
                    index ? 'border-hair-paper border-t' : 'border-hair-paper-strong border-t-2'
                  }
                >
                  <td className={CELL_TIGHT}>{row.label}</td>
                  {STRATEGIES.map(strategy => (
                    <td key={strategy.key} className={`${CELL_TIGHT} font-mono tabular-nums`}>
                      {metric(readings?.[strategy.key]?.[row.key], row.unit)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </PanelBody>
      <PanelFoot>
        <BandKey />
        <span className="min-w-0 flex-1 truncate text-right font-mono text-[12px]">
          {loading ? '' : readings?.mobile?.url || readings?.desktop?.url || 'not measured yet'}
        </span>
        <MeasureButton onClick={() => measure(siteId)} busy={busy || loading} label="Measure" />
      </PanelFoot>
    </Panel>
  )
}

export default function VitalsView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const {
    sites: measured,
    error,
    loading,
    measuring,
    measure,
  } = useSpeedFeed({
    token,
    enabled: Boolean(token),
  })
  const { siteIds, siteId, scopeLabel, scopeName } = useConsole()
  // Filtered by the chosen site IDs, not the window's rows: those empty during every
  // window change and would blank the table.
  const sites = useMemo(() => {
    if (!siteIds.length) return measured
    const held = new Set(siteIds)
    return measured.filter(site => held.has(site.site_id))
  }, [measured, siteIds])
  // Branch on the ID, not the found row: rows are empty until readings land, which
  // would flash the account-wide table first.
  const site = siteId ? sites.find(row => row.site_id === siteId) : null
  const [device, setDevice] = useState('mobile')
  const remembered = recalledRows(ROWS_KEY, 5, ROW_HEIGHT.plain)

  if (error && !measured.length) return <SectionNotice>{error}</SectionNotice>

  return (
    <ConsolePage
      areas={error ? ['note', 'reading'] : ['reading']}
      rows={error ? 'auto minmax(0,1fr)' : 'minmax(0,1fr)'}
    >
      {error && (
        <Area area="note">
          <ConsoleError>{error}</ConsoleError>
        </Area>
      )}

      {siteId ? (
        <SiteReading
          name={scopeName || (site ? displayDomain(site.name) : '')}
          site={site}
          siteId={siteId}
          loading={loading}
          measuring={measuring}
          measure={measure}
        />
      ) : (
        <EstateTable
          title={scopeLabel}
          sites={sites}
          loading={loading}
          measuring={measuring}
          measure={measure}
          device={device}
          onDevice={setDevice}
          placeholder={remembered}
        />
      )}
    </ConsolePage>
  )
}
