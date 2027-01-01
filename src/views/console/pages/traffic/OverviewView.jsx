import { useMemo } from 'react'
import { ExternalLink } from 'lucide-react'
import { useAnalyticsFeed } from '@hooks/console/useAnalyticsFeed'
import { useConsole } from '@hooks/console/useConsole'
import { HeatChart } from '../../../../components/charts/HeatChart'
import { WeeksChart } from '../../../../components/charts/WeeksChart'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { PageHead } from '../../../../components/console/PageHead'
import { Panel } from '../../../../components/console/Panel'
import { RankedList } from '../../../../components/console/RankedList'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SiteIcon } from '../../../../components/console/SiteIcon'
import { SkeletonBar } from '../../../../components/console/SkeletonBar'
import { SkeletonList } from '../../../../components/console/SkeletonList'
import { SourceMark } from '../../../../components/console/SourceMark'
import { StatCard } from '../../../../components/console/StatCard'
import {
  compactCount,
  duration,
  fullCount,
} from '../../../../utils/analytics/AnalyticsFormatUtility'
import { busiestLine, heatOf } from '../../../../utils/console/HeatUtility'
import { visitorGroups } from '../../../../utils/console/OnNowUtility'
import { bySource, pageVisitors, topPages } from '../../../../utils/console/RankingUtility'
import { siteName } from '../../../../utils/console/SiteNameUtility'
import { pagesChange, siteColor, weeksOf } from '../../../../utils/console/WeeksUtility'
import { MoneyBlock } from '../../parts/board/MoneyBlock'
import { NeedsBlock } from '../../parts/board/NeedsBlock'
import { SpeedBlock } from '../../parts/board/SpeedBlock'
import { VisitorsBlock } from '../../parts/board/VisitorsBlock'
import { UnassignedNotice } from '../../parts/shell/UnassignedNotice'

// A whole quarter is read once for the twelve weeks and the comparison, and moves slowly.
const QUARTER = { days: 90 }
const QUARTER_POLL_MS = 600_000

// A week is the longest stretch the record answers hour by hour.
const WEEK_MINUTES = 10_080
const HEAT_POLL_MS = 300_000

function OnNow({ span, color }) {
  const { bulk, live, liveLoading, liveNow, liveSites, liveWindow, siteIds } = useConsole()
  const groups = visitorGroups(liveSites, siteIds)
  // A failed read is not "nobody here", so it says it failed and shows no count.
  const failed = Boolean(live.error) && !live.data
  const rows = groups.map(row => ({
    key: row.key,
    value: row.n,
    text: fullCount(row.n),
    // Two sites can share a path like "/", so with several sites the row adds the site name.
    name: bulk ? `${siteName(row.site)}${row.path === '/' ? '' : ` ${row.path}`}` : row.path,
    title: `${row.path}, came from ${row.campaign ? `${row.source}, ${row.campaign}` : row.source}`,
    end: <SourceMark name={row.source} labelled />,
  }))

  return (
    <Panel
      span={span}
      color={color}
      title={failed || liveLoading ? 'On now' : `${fullCount(liveNow)} on now`}
      note={failed ? null : `Counted over the ${liveWindow}.`}
    >
      {liveLoading ? (
        <SkeletonList rows={4} />
      ) : (
        <RankedList
          rows={rows}
          loading={liveLoading}
          empty={
            failed
              ? 'The live count is not answering. Trying again every few seconds.'
              : `Nobody is on ${bulk ? 'any of these sites' : 'the site'} right now.`
          }
        />
      )}
    </Panel>
  )
}

function WhoGotThem({ weeks }) {
  const { inScope, loading, pickSite } = useConsole()
  const rows = [...inScope]
    .sort((a, b) => (b.visitors || 0) - (a.visitors || 0) || String(a.name).localeCompare(b.name))
    .map(row => ({
      key: row.site_id,
      name: siteName(row.name),
      title: `Show only ${row.name}`,
      value: row.visitors || 0,
      text: fullCount(row.visitors),
      end: row.live ? `${fullCount(row.live)} on` : null,
      live: true,
      onPick: () => pickSite(row.site_id),
      ...siteColor(weeks, row.site_id),
    }))

  return (
    <Panel span={4} rows={2} title="Who got them" busy={loading}>
      <RankedList rows={rows} loading={loading} empty="No sites are reporting yet." waiting={10} />
    </Panel>
  )
}

function TwelveWeeks({ weeks, loading, failed }) {
  const series = weeks?.series.map(one => ({
    ...one,
    name: one.rest ? `The other ${one.rest}` : siteName(one.host),
  }))
  return (
    <Panel span={8} title="Twelve weeks" aside="pages opened each week" busy={loading}>
      {loading ? (
        <SkeletonBar className="w-full flex-shrink-0 rounded-[20px]" height="h-[240px]" />
      ) : weeks?.weeks.some(week => week.total) ? (
        <WeeksChart weeks={weeks.weeks} series={series} />
      ) : (
        <p className="console-none">
          {failed
            ? 'The twelve weeks did not arrive. They are asked for again in a few seconds.'
            : 'Nobody has opened a page in the last twelve weeks.'}
        </p>
      )}
    </Panel>
  )
}

function ShowUp() {
  const { siteIds, token } = useConsole()
  const params = useMemo(() => ({ minutes: WEEK_MINUTES, sites: siteIds }), [siteIds])
  const recorded = useAnalyticsFeed({
    token,
    view: 'live-history',
    params,
    intervalMs: HEAT_POLL_MS,
  })
  const heat = useMemo(() => heatOf(recorded.data?.points), [recorded.data])
  return (
    <Panel
      span={8}
      color="navy"
      title="When people show up"
      note={recorded.loading ? null : busiestLine(heat.top)}
      busy={recorded.loading}
    >
      {recorded.loading ? (
        <SkeletonBar className="w-full rounded-[16px]" height="h-[250px]" />
      ) : heat.peak ? (
        <HeatChart rows={heat.rows} peak={heat.peak} />
      ) : (
        <p className="console-none">
          {recorded.error || 'Nobody has been on in the last seven days.'}
        </p>
      )}
    </Panel>
  )
}

function Totals() {
  const { detail, loading, totals } = useConsole()
  const visits = totals?.sessions || 0
  const pages = totals?.pageviews || 0
  const people = totals?.visitors || 0
  const fresh = Math.min(totals?.new_visitors || 0, people)
  const devices = detail?.devices || []
  const seen = devices.reduce((sum, one) => sum + (one.sessions || 0), 0)
  const phones = devices.find(one => one.name === 'mobile')?.sessions || 0
  const figures = [
    {
      label: 'New people',
      value: compactCount(fresh),
      caption: people ? `${compactCount(people - fresh)} had been before` : 'nobody yet',
    },
    {
      label: 'Visits',
      value: compactCount(visits),
      caption: visits ? `${(pages / visits).toFixed(1)} pages each` : 'none yet',
    },
    {
      label: 'Time on the site',
      value: duration(totals?.avg_session_ms),
      caption: 'an average visit',
    },
    {
      label: 'Left after one page',
      value: `${Math.round(totals?.bounce_rate || 0)}%`,
      caption: 'of visits',
    },
    seen
      ? {
          label: 'On a phone',
          value: `${Math.round((phones / seen) * 100)}%`,
          caption: 'of visits',
        }
      : null,
  ].filter(Boolean)
  return (
    <div className="console-stats" style={{ '--cols': figures.length }} aria-busy={loading}>
      {figures.map(figure => (
        <StatCard key={figure.label} {...figure} loading={loading} />
      ))}
    </div>
  )
}

function Pages({ span, color }) {
  const { bulk, detail, loading } = useConsole()
  const rows = topPages(detail?.pages).map(page => ({
    key: `${page.site ?? ''}${page.path}`,
    name: bulk ? `${siteName(page.site)}${page.path === '/' ? '' : ` ${page.path}`}` : page.path,
    title: `${page.site ?? ''}${page.path}`,
    value: pageVisitors(page),
    text: fullCount(pageVisitors(page)),
  }))
  return (
    <Panel span={span} color={color} title="What they looked at" busy={loading}>
      <RankedList rows={rows} loading={loading} empty="No pages were opened in this stretch." />
    </Panel>
  )
}

function Sources({ span }) {
  const { detail, loading } = useConsole()
  const rows = bySource(detail?.referrers || []).map(row => ({
    key: row.name,
    name: row.name === 'Direct' ? 'Typed it in or tapped a link' : row.name,
    icon: <SourceMark name={row.name} />,
    value: row.visitors,
    text: fullCount(row.visitors),
    title: row.name,
    color: 'var(--series-rest)',
    ink: 'var(--console-navy)',
  }))
  return (
    <Panel span={span} title="How they found you" busy={loading}>
      <RankedList rows={rows} loading={loading} empty="Nobody has arrived in this stretch." />
    </Panel>
  )
}

export default function OverviewView() {
  const {
    bulk,
    days,
    detail,
    live,
    overview,
    role,
    scopeLabel,
    scopeName,
    scopePicker,
    siteIds,
    token,
    unassigned,
    unreachable,
  } = useConsole()
  const quarter = useAnalyticsFeed({
    token,
    view: 'overview',
    params: QUARTER,
    intervalMs: QUARTER_POLL_MS,
  })
  const sites = useMemo(() => {
    const all = quarter.data?.sites || []
    return siteIds.length ? all.filter(site => siteIds.includes(site.site_id)) : all
  }, [quarter.data, siteIds])
  const weeks = useMemo(() => weeksOf(sites), [sites])
  const change = useMemo(() => pagesChange(sites, days), [sites, days])

  const name = bulk ? null : scopeName
  const head = (
    <PageHead title={name ? scopeLabel : 'Board'}>
      {name && (
        <a
          className="console-pill"
          href={`https://${name}`}
          target="_blank"
          rel="noreferrer"
          title={name}
        >
          <SiteIcon host={name} name={name} />
          Visit Site
          <ExternalLink className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
        </a>
      )}
      {scopePicker}
    </PageHead>
  )

  if (unassigned) {
    return (
      <>
        {head}
        <UnassignedNotice />
      </>
    )
  }

  // The live feed works on its own, so the "now" block stays beside the notice.
  if (unreachable) {
    return (
      <>
        {head}
        <SectionNotice title="The Visitor Numbers Are Not Answering">
          They are asked for again every few seconds, and come back here on their own.
        </SectionNotice>
        <ConsolePage>
          {!(live.error && !live.data) && <OnNow />}
          {role === 'admin' && <NeedsBlock />}
        </ConsolePage>
      </>
    )
  }

  const series = detail?.series || overview.data?.series || []
  const grain = detail?.grain || overview.data?.grain || 'day'
  const studio = bulk && role === 'admin'
  const chart = (
    <TwelveWeeks weeks={weeks} loading={quarter.loading} failed={Boolean(quarter.error)} />
  )

  return (
    <>
      {head}
      <ConsolePage>
        <VisitorsBlock series={series} grain={grain} change={change} />
        {studio ? <NeedsBlock /> : <OnNow span={4} color="yellow" />}
        {studio ? <MoneyBlock /> : <SpeedBlock />}

        {bulk ? <WhoGotThem weeks={weeks} /> : <Sources span={4} />}
        {chart}
        {!bulk && <Pages span={4} />}
        <ShowUp />

        <Totals />

        {studio && <OnNow span={4} />}
        {bulk && <Pages span={studio ? 4 : 6} />}
        {bulk && <Sources span={studio ? 4 : 6} />}
      </ConsolePage>
    </>
  )
}
