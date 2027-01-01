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
import { CHART_HEIGHT } from '../../../../constants/console/ConsoleTokenConstants'
import { SiteIcon } from '../../../../components/console/SiteIcon'

// The totals strip is drawn by the frame above every traffic section, so this page leaves it out.

// The table head's column count, so placeholder rows line up.
const SITE_CELLS = 3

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
          <ul className="console-ranked" aria-label="Visitors on now">
            {rows.map(row => {
              // Two sites can share a path like "/", so with several sites the row adds the site name.
              const page = bulk ? `${row.site}${row.path}` : row.path
              const from = row.campaign ? `${row.source} · ${row.campaign}` : row.source
              return (
                <li key={row.key}>
                  <span
                    aria-hidden="true"
                    className="console-ranked-fill"
                    style={{ width: `${Math.max(1.5, (row.n / peak) * 100)}%` }}
                  />
                  <span className="truncate" title={page}>
                    {page}
                  </span>
                  <span className="flex max-w-[45%] flex-shrink-0 items-center gap-3">
                    <span className="min-w-0 truncate text-paper-soft" title={`Came from ${from}`}>
                      {from}
                    </span>
                    <span className="console-ranked-value">{fullCount(row.n)}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="console-none">{empty}</p>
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
              <th scope="col" className="w-[56%]">
                Site
              </th>
              <th scope="col" className="is-end w-[26%]">
                Visitors
              </th>
              <th scope="col" className="is-end w-[18%]">
                Now
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={SITE_CELLS} rows={4} />
            ) : rows.length ? (
              rows.map(row => (
                <tr key={row.site_id}>
                  <td>
                    <span className="flex min-w-0 items-center gap-2">
                      <SiteIcon host={row.name} name={row.name} />
                      <span className="truncate" title={row.name}>
                        {row.name}
                      </span>
                    </span>
                  </td>
                  <td className="is-end">{fullCount(row.visitors)}</td>
                  <td className={`is-end ${row.live ? 'text-accent' : 'text-paper-soft'}`}>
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
      <ConsolePage areas={['notice now']} cols="minmax(0,2fr) minmax(0,1fr)" rows="auto">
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
      rows="minmax(0,17fr) minmax(0,15fr) minmax(0,22fr)"
      min="54rem"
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
