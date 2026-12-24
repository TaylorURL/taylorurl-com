import { useMemo } from 'react'
import { useAnalyticsFeed } from '@hooks/console/useAnalyticsFeed'
import { useConsole } from '@hooks/console/useConsole'
import { useSession } from '@hooks/sessions/useSession'
import { LiveHistoryChart } from '../../../../components/charts/LiveHistoryChart'
import { TrafficChart } from '../../../../components/charts/TrafficChart'
import { fullCount } from '../../../../utils/analytics/AnalyticsFormatUtility'
import { visitorGroups } from '../../../../utils/console/OnNowUtility'
import { bySource, pageVisitors, topPages } from '../../../../utils/console/RankingUtility'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { EmptyFill } from '../../../../components/console/EmptyFill'
import { EmptyRow } from '../../../../components/console/EmptyRow'
import { Panel } from '../../../../components/console/Panel'
import { PanelBody } from '../../../../components/console/PanelBody'
import { PanelFill } from '../../../../components/console/PanelFill'
import { PanelFoot } from '../../../../components/console/PanelFoot'
import { RankedList } from '../../../../components/console/RankedList'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonBox } from '../../../../components/console/SkeletonBox'
import { SkeletonList } from '../../../../components/console/SkeletonList'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import {
  CELL_END,
  CELL_TIGHT,
  CHART_HEIGHT,
  TH_END,
  TH_TIGHT,
} from '../../../../constants/console/ConsoleTokenConstants'
import { SiteIcon } from '../../../../components/console/SiteIcon'

// The totals strip is drawn by the frame above every traffic section, so this page leaves it out.

// Must match the table head's columns so placeholder rows line up.
const SITE_CELLS = [CELL_TIGHT, CELL_END, CELL_END]

// The record keeps a month of minutes, so the longer windows show the last 30 days of it.
const LIVE_SPAN = {
  1: { minutes: 1440, label: 'last 24 hours' },
  7: { minutes: 10080, label: 'last 7 days' },
  30: { minutes: 43200, label: 'last 30 days' },
  90: { minutes: 43200, label: 'last 30 days' },
}

// The record gains one reading a minute, so a slower poll than the live count is enough.
const LIVE_HISTORY_POLL_MS = 60_000

function LiveOverTime({ area }) {
  const { days, siteIds } = useConsole()
  const { session } = useSession()
  const span = LIVE_SPAN[days] ?? LIVE_SPAN[1]
  const params = useMemo(() => ({ minutes: span.minutes, sites: siteIds }), [span, siteIds])
  const recorded = useAnalyticsFeed({
    token: session?.access_token ?? null,
    view: 'live-history',
    params,
    intervalMs: LIVE_HISTORY_POLL_MS,
  })
  const points = recorded.data?.points || []
  const step = recorded.data?.step_minutes ?? 15
  const peak = recorded.data?.peak ?? null

  return (
    <Panel area={area} title="On at once" aside={span.label} busy={recorded.loading}>
      <PanelFill minHeight={CHART_HEIGHT.live}>
        {recorded.loading ? (
          <SkeletonBox height="100%" className="px-2 py-3" />
        ) : recorded.error ? (
          <EmptyFill>{recorded.error}</EmptyFill>
        ) : points.length > 1 ? (
          <div className="px-2 py-3">
            <LiveHistoryChart points={points} step={step} fill />
          </div>
        ) : (
          <EmptyFill>Nothing has been recorded over this window yet.</EmptyFill>
        )}
      </PanelFill>
      <PanelFoot>
        <span>Counted every minute.</span>
        {!recorded.loading && !recorded.error && peak ? (
          <span>Most at once: {fullCount(peak)}</span>
        ) : null}
      </PanelFoot>
    </Panel>
  )
}

function OnNow({ area }) {
  const { bulk, live, liveLoading, liveNow, liveSites, siteIds } = useConsole()
  const rows = visitorGroups(liveSites, siteIds)
  const peak = Math.max(1, ...rows.map(row => row.n))
  // A failed read is not "nobody here", so it says it failed and shows no count.
  const failed = Boolean(live.error) && !live.data
  const empty = failed
    ? 'The live count is not answering. Trying again every few seconds.'
    : `Nobody is on ${bulk ? 'any of these sites' : 'the site'} right now.`

  return (
    <Panel
      area={area}
      title={bulk ? 'On your sites now' : 'On the site now'}
      aside={failed ? null : `${fullCount(liveNow)} ${liveNow === 1 ? 'visitor' : 'visitors'}`}
      loading={liveLoading}
    >
      <PanelBody>
        {liveLoading ? (
          <SkeletonList rows={5} />
        ) : rows.length ? (
          <ul className="flex flex-col gap-px p-2" aria-label="Visitors on now">
            {rows.map(row => {
              // Two sites can share a path like "/", so with several sites the row adds the site name.
              const page = bulk ? `${row.site}${row.path}` : row.path
              const from = row.campaign ? `${row.source} · ${row.campaign}` : row.source
              return (
                <li
                  key={row.key}
                  className="relative flex items-center justify-between gap-3 overflow-hidden rounded-[var(--console-radius-sm)] px-3 py-1.5 text-[13px] transition-colors duration-150 ease-out-soft hover:bg-[color:var(--console-row-hover)]"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 rounded-[var(--console-radius-sm)] bg-[color:var(--wash-accent)] transition-[width] duration-300 ease-out-soft"
                    style={{ width: `${Math.max(1.5, (row.n / peak) * 100)}%` }}
                  />
                  <span className="relative min-w-0 truncate" title={page}>
                    {page}
                  </span>
                  <span className="relative flex min-w-0 max-w-[60%] flex-shrink-0 items-center gap-3">
                    <span className="min-w-0 truncate text-paper-soft" title={`Came from ${from}`}>
                      {from}
                    </span>
                    <span className="flex-shrink-0 font-mono tabular-nums text-paper-soft">
                      {fullCount(row.n)}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{empty}</p>
        )}
      </PanelBody>
    </Panel>
  )
}

function YourSites({ area }) {
  const { inScope, loading, windowLabel } = useConsole()
  const rows = [...inScope].sort(
    (a, b) => (b.visitors || 0) - (a.visitors || 0) || String(a.name).localeCompare(b.name)
  )

  return (
    <Panel area={area} title="Your sites" aside={windowLabel}>
      <PanelBody>
        <table className="console-table" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className={`${TH_TIGHT} w-[56%]`}>
                Site
              </th>
              <th scope="col" className={`${TH_END} w-[26%]`}>
                Visitors
              </th>
              <th scope="col" className={`${TH_END} w-[18%]`}>
                Now
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={SITE_CELLS} rows={4} />
            ) : rows.length ? (
              rows.map(row => (
                <tr key={row.site_id} className="border-hair-paper border-t">
                  <td className={CELL_TIGHT}>
                    <span className="flex min-w-0 items-center gap-2">
                      <SiteIcon host={row.name} name={row.name} />
                      <span className="truncate" title={row.name}>
                        {row.name}
                      </span>
                    </span>
                  </td>
                  <td className={`${CELL_END} font-mono tabular-nums`}>
                    {fullCount(row.visitors)}
                  </td>
                  <td
                    className={`${CELL_END} font-mono tabular-nums ${row.live ? 'text-accent' : 'text-paper-soft'}`}
                  >
                    {fullCount(row.live)}
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow cols={SITE_CELLS}>No sites are reporting yet.</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
    </Panel>
  )
}

export default function OverviewView() {
  const { bulk, detail, knownSites, loading, overview, role, unreachable } = useConsole()

  // The frame already tells a client with no linked site; empty cards would repeat it.
  if (role === 'client' && overview.data && !knownSites.length) return null

  // The live feed works on its own, so the "now" card stays beside the notice.
  if (unreachable) {
    return (
      <ConsolePage
        areas={['notice now', '. now']}
        cols="minmax(0,2fr) minmax(0,1fr)"
        rows="auto minmax(0,1fr)"
      >
        <SectionNotice area="notice">
          The traffic figures are not answering. Trying again every few seconds.
        </SectionNotice>
        <OnNow area="now" />
      </ConsolePage>
    )
  }

  const series = detail?.series || overview.data?.series || []
  const grain = detail?.grain || overview.data?.grain || 'day'

  const pages = topPages(detail?.pages)
  const sources = bySource(detail?.referrers || [])

  return (
    <ConsolePage
      areas={
        bulk
          ? ['chart chart now', 'history history now', 'sites pages sources']
          : ['chart chart now', 'history history now', 'pages pages sources']
      }
      cols="minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)"
      rows="minmax(0,1.1fr) minmax(0,0.8fr) minmax(0,1fr)"
    >
      <Panel
        area="chart"
        title="Visits"
        aside={`Pageviews, with sessions dashed, ${grain === 'hour' ? 'by the hour' : 'by the day'}`}
        busy={loading}
      >
        <PanelFill minHeight={CHART_HEIGHT.traffic}>
          {loading ? (
            <SkeletonBox height="100%" className="px-2 py-3" />
          ) : series.length ? (
            <div className="px-2 py-3">
              <TrafficChart series={series} grain={grain} fill />
            </div>
          ) : (
            <EmptyFill>No visits in this window.</EmptyFill>
          )}
        </PanelFill>
      </Panel>

      <OnNow area="now" />

      <LiveOverTime area="history" />

      {bulk && <YourSites area="sites" />}

      <Panel area="pages" title="Top pages" aside="by visitors" busy={loading}>
        <PanelBody>
          <RankedList
            rows={pages}
            nameOf={page => (bulk ? `${page.site}${page.path}` : page.path)}
            valueOf={pageVisitors}
            formatValue={fullCount}
            empty="No pages were opened in this window."
            loading={loading}
          />
        </PanelBody>
      </Panel>

      <Panel area="sources" title="Where visitors came from" aside="by visitors" busy={loading}>
        <PanelBody>
          <RankedList
            rows={sources}
            nameOf={row => row.name}
            valueOf={row => row.visitors}
            formatValue={fullCount}
            empty="No arrivals were recorded in this window."
            loading={loading}
          />
        </PanelBody>
      </Panel>
    </ConsolePage>
  )
}
