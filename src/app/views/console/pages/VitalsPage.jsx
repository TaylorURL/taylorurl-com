import { useMemo } from 'react'
import { Gauge, Smartphone, Monitor } from 'lucide-react'
import { useSession } from '@hooks/useSession'
import { useConsole } from '../lib/context'
import { useSpeedFeed } from '@hooks/useSpeedFeed'
import { displayDomain } from '@utils/domains'
import {
  Badge,
  ConsoleError,
  ConsolePage,
  ConsoleRail,
  EmptyRow,
  Metric,
  Panel,
  PanelFoot,
  PanelGrid,
  SectionNotice,
  SkeletonRows,
} from '../ui'
import { CELL, MONO_LABEL, QUIET, TH } from '../lib/tokens'
import { SiteIcon } from '../SiteIcon'

/**
 * What a page costs the person opening it, measured by Google's PageSpeed
 * Insights on both of the devices it reports for.
 *
 * A reading is stored and shown with the time it was taken rather than
 * measured on arrival, because the measurement is two real page loads on
 * Google's hardware and takes the better part of a minute. Measuring is
 * therefore something asked for, one site at a time.
 *
 * The bands are Lighthouse's own: 90 and over is good, 50 to 89 needs work,
 * under 50 is poor. A score is drawn in its band rather than described in a
 * paragraph, and the three bands stand in the rail as a key, because a
 * dashboard states figures and a reader who needs the key needs it beside the
 * figures rather than above them.
 */

const STRATEGIES = [
  {
    key: 'mobile',
    label: 'Mobile',
    Icon: Smartphone,
    // Why the same page scores lower here belongs to the card carrying the
    // lower score, rather than to a paragraph a reader has to hold in mind
    // while they scroll down to it.
    conditions: 'A phone on a slow connection',
  },
  {
    key: 'desktop',
    label: 'Desktop',
    Icon: Monitor,
    conditions: 'A computer on a fast connection',
  },
]

const CATEGORIES = [
  { key: 'performance', label: 'Performance' },
  { key: 'accessibility', label: 'Accessibility' },
  { key: 'best_practices', label: 'Best Practices' },
  { key: 'seo', label: 'SEO' },
]

const METRICS = [
  { key: 'lcp_ms', label: 'Largest Contentful Paint', unit: 'seconds' },
  { key: 'fcp_ms', label: 'First Contentful Paint', unit: 'seconds' },
  { key: 'tbt_ms', label: 'Total Blocking Time', unit: 'ms' },
  { key: 'si_ms', label: 'Speed Index', unit: 'seconds' },
  { key: 'cls', label: 'Cumulative Layout Shift', unit: 'raw' },
]

// Lighthouse's own three bands, named the way Google names them, so a reader
// who has seen a PageSpeed report reads the same words here.
const BANDS = [
  { range: '90 to 100', tone: 'good', label: 'Good' },
  { range: '50 to 89', tone: 'warn', label: 'Needs Improvement' },
  { range: '0 to 49', tone: 'bad', label: 'Poor' },
]

function band(value) {
  if (value === null || value === undefined) return 'plain'
  if (value >= 90) return 'good'
  if (value >= 50) return 'warn'
  return 'bad'
}

/** One score in its band, or the mark for a reading that has not been taken. */
function Score({ value }) {
  if (value === null || value === undefined) {
    return <span className="text-paper-faint">—</span>
  }
  return <Badge tone={band(value)}>{value}</Badge>
}

function metric(value, unit) {
  if (value === null || value === undefined) return '—'
  if (unit === 'seconds') return `${(value / 1000).toFixed(1)}s`
  if (unit === 'ms') return `${Math.round(value)}ms`
  return Number(value).toFixed(3)
}

/** How long ago, in the coarsest unit that still says something. */
function since(stamp) {
  if (!stamp) return 'not measured yet'
  const minutes = Math.round((Date.now() - new Date(stamp).getTime()) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

// The console's quiet control, held to a finger's height: this one is offered
// once per row of a table read on a phone, where the row beside it is the only
// other thing to hit.
function MeasureButton({ onClick, busy, label }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className={`${QUIET} h-11`}>
      <Gauge className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
      {busy ? 'Measuring' : label}
    </button>
  )
}

/** One device's reading in full: four scores, then what they were built from. */
function StrategyCard({ strategy, reading, busy, loading, onMeasure }) {
  const { Icon } = strategy
  return (
    <Panel title={strategy.label} aside={strategy.conditions} busy={busy || loading}>
      {/* Label against figure, down one column. The scores and the timings are
          two different kinds of answer, so a rule separates them rather than a
          heading repeating what each label already says. */}
      <dl>
        {CATEGORIES.map(category => (
          <Metric
            key={category.key}
            label={category.label}
            value={<Score value={reading?.[category.key]} />}
            loading={loading}
          />
        ))}
      </dl>

      <dl className="border-hair-paper border-t">
        {METRICS.map(row => (
          <Metric
            key={row.key}
            label={row.label}
            value={metric(reading?.[row.key], row.unit)}
            loading={loading}
          />
        ))}
        <Metric label="Measured" value={since(reading?.fetched_at)} loading={loading} />
      </dl>

      <PanelFoot>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <Icon
            className="text-paper-faint h-4 w-4 flex-shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="min-w-0 truncate font-mono text-[12px]">
            {loading ? '' : reading?.url || 'not measured yet'}
          </span>
        </span>
        <MeasureButton onClick={onMeasure} busy={busy || loading} label="Measure" />
      </PanelFoot>
    </Panel>
  )
}

export default function VitalsPage() {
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
  // The console's own site picker is the scope here too, so Vitals answers to
  // the same control as every other section rather than carrying a second one.
  const { inScope, siteId } = useConsole()
  // The readings come from their own feed over every site the account holds,
  // so the scope is applied here: a chosen pair is two rows in the table below
  // rather than the whole estate with two of them meant.
  const sites = useMemo(() => {
    const held = new Set(inScope.map(row => row.site_id))
    return measured.filter(site => held.has(site.site_id))
  }, [measured, inScope])
  // Branching on the id rather than on the row it finds. `sites` is empty until
  // the readings land, so a scoped visit that waited for the row drew the
  // account-wide table first and replaced it with the two cards a moment later.
  const scoped = siteId ? sites.find(site => site.site_id === siteId) : null

  if (error && !measured.length) return <SectionNotice>{error}</SectionNotice>

  return (
    <ConsolePage>
      <ConsoleError>{error}</ConsoleError>

      <ConsoleRail
        rail={
          <Panel title="Score Bands" aside="Lighthouse, 0 to 100">
            <dl>
              {BANDS.map(entry => (
                <Metric
                  key={entry.range}
                  label={entry.range}
                  value={<Badge tone={entry.tone}>{entry.label}</Badge>}
                />
              ))}
            </dl>
          </Panel>
        }
      >
        {siteId ? (
          <PanelGrid>
            {STRATEGIES.map(strategy => (
              <StrategyCard
                key={strategy.key}
                strategy={strategy}
                reading={scoped?.readings?.[strategy.key]}
                busy={Boolean(scoped) && measuring === scoped.site_id}
                loading={loading}
                onMeasure={() => scoped && measure(scoped.site_id)}
              />
            ))}
          </PanelGrid>
        ) : (
          <Panel
            title="Every Site"
            aside={
              sites.length === measured.length
                ? `${sites.length} tracked`
                : `${sites.length} of ${measured.length}`
            }
            loading={loading}
          >
            <div className="overflow-x-auto">
              {/* Measured columns rather than shared-out ones: a domain takes
                  the width a domain needs and the two scores follow it, instead
                  of a name and a figure sitting at opposite edges of the card
                  with a hand's width of nothing between them. */}
              <table
                className="w-full min-w-[620px] table-fixed border-collapse text-[13px]"
                aria-busy={loading}
              >
                <thead>
                  <tr>
                    <th scope="col" className={`${TH} w-[18rem]`}>
                      Site
                    </th>
                    <th scope="col" className={`${TH} w-[6rem]`}>
                      Mobile
                    </th>
                    <th scope="col" className={`${TH} w-[6rem]`}>
                      Desktop
                    </th>
                    <th scope="col" className={`${TH} w-[7rem]`}>
                      Measured
                    </th>
                    <th scope="col" className={`${TH} text-right`}>
                      <span className="sr-only">Measure</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading && <SkeletonRows cols={5} rows={5} />}
                  {sites.map(site => {
                    const mobile = site.readings?.mobile
                    const desktop = site.readings?.desktop
                    return (
                      <tr key={site.site_id} className="border-hair-paper border-t">
                        <td className={CELL}>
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
                        <td className={CELL}>
                          <Score value={mobile?.performance} />
                        </td>
                        <td className={CELL}>
                          <Score value={desktop?.performance} />
                        </td>
                        <td
                          className={`${MONO_LABEL} text-paper-faint whitespace-nowrap px-5 py-3`}
                        >
                          {since(mobile?.fetched_at || desktop?.fetched_at)}
                        </td>
                        <td className="px-5 py-1.5 text-right">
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
                    <EmptyRow cols={5}>No sites are linked to this account yet.</EmptyRow>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        )}
      </ConsoleRail>
    </ConsolePage>
  )
}
