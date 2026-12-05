import { useMemo } from 'react'
import { useConsole } from '../lib/context'
import { useAnalyticsFeed } from '@hooks/useAnalytics'
import { useSession } from '@hooks/useSession'
import { LiveHistory } from '../../analytics/charts'
import { fullCount } from '../../analytics/lib/format'
import {
  ConsolePage,
  Panel,
  PanelFoot,
  PanelGrid,
  RankedList,
  SkeletonBox,
  SkeletonList,
} from '../ui'
import { CHART_HEIGHT } from '../lib/tokens'
import ReadingNow from './ReadingNow'
import { SiteIcon } from '../SiteIcon'

/**
 * The live section: how many are reading, how that has moved, who they are and
 * where they are reading from.
 *
 * Every figure here comes from the presence table's five-minute window rather
 * than the traffic history, so the section answers in a fraction of the time
 * the windowed ones take - and none of it is a total for a day, which is what
 * the strip above already carries.
 *
 * The count leads, and it leads with its own history rather than with a line
 * that starts empty. The presence table answers who is here and remembers
 * nothing, so a chart drawn from it could only begin when somebody opened the
 * page and would die on a reload. The database counts the sites every minute
 * instead, on its own clock, and this reads that record - which means the shape
 * of the morning is on screen the moment the section opens, and the window in
 * the bar changes how much of it is shown.
 *
 * The lists sit level with each other underneath: neither is ever more than a
 * few readers long, so the pair reads as one answer to what is happening this
 * minute rather than as two sections stacked.
 */

// How much of the record the chart draws, against the window the bar is set to.
// The bar's windows answer questions about traffic over days; concurrency over
// ninety days at six-hour steps is a different chart and not a better one, so
// the longest this shows is a month.
const SPAN_MINUTES = { 1: 1440, 7: 10080, 30: 43200, 90: 43200 }

const POLL_MS = 60_000

/** The clock a point is labelled with, at the grain the range came back at. */
function label(at, step) {
  const when = new Date(at)
  if (step <= 60) {
    return when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  }
  return when.toLocaleString(undefined, { weekday: 'short', hour: 'numeric' })
}

export default function LivePage() {
  const { days, inScope, liveForSite, liveLoading, liveNow, liveSites, loading, siteId, siteIds } =
    useConsole()
  const { session } = useSession()
  // Where the readers in scope are, which is one site's places when one is in
  // scope and the places of every site in scope otherwise.
  const inScopeIds = new Set(inScope.map(row => row.site_id))
  const places = siteId
    ? liveForSite?.places || []
    : liveSites.filter(entry => inScopeIds.has(entry.site_id)).flatMap(entry => entry.places || [])

  // The record is the database's, taken every minute whether or not anybody is
  // looking, so the chart is already drawn when the section opens and survives
  // a reload. It is re-read on its own slow clock: a minute-by-minute record
  // gains nothing from being asked for ten times a minute.
  const params = useMemo(
    () => ({ minutes: SPAN_MINUTES[days] ?? 1440, sites: siteIds }),
    [days, siteIds]
  )
  const recorded = useAnalyticsFeed({
    token: session?.access_token ?? null,
    view: 'live-history',
    params,
    intervalMs: POLL_MS,
  })

  const step = recorded.data?.step_minutes ?? 15
  const history = (recorded.data?.points || []).map(point => ({
    at: label(point.at, step),
    live: point.live,
    peak: point.peak,
  }))
  const peak = recorded.data?.peak ?? null

  // Every site the account holds, not only the ones with somebody on them, so
  // the list is the same length from one minute to the next and a site dropping
  // to nobody is read as a nought rather than as a row that went missing.
  const perSite = inScope.map(row => ({
    name: row.name,
    live: liveSites.find(entry => entry.site_id === row.site_id)?.live ?? 0,
  }))

  return (
    <ConsolePage>
      <Panel
        title="Over Time"
        aside={`${fullCount(liveNow)} reading`}
        loading={liveLoading || recorded.loading}
      >
        {recorded.loading ? (
          <SkeletonBox height={CHART_HEIGHT.hour} className="px-3 pt-4" />
        ) : history.length > 1 ? (
          <div className="px-3 pt-4">
            <LiveHistory series={history} />
          </div>
        ) : (
          <div
            className="flex items-center justify-center px-5 text-[13px] text-paper-soft"
            style={{ height: CHART_HEIGHT.hour }}
          >
            Nothing has been recorded over this window yet.
          </div>
        )}
        <PanelFoot>
          <span>Counted every minute.</span>
          {!recorded.loading && peak ? <span>Most at once: {fullCount(peak)}</span> : null}
        </PanelFoot>
      </Panel>

      <PanelGrid>
        <ReadingNow />

        <Panel title="Where They Are" aside="nearest network location" busy={liveLoading}>
          {liveLoading ? (
            <SkeletonList />
          ) : places.length ? (
            <ul className="divide-y divide-[color:var(--paper-hairline)]">
              {places.map(place => (
                <li
                  key={`${place.country}-${place.city}`}
                  className="flex items-baseline gap-3 px-5 py-2.5 text-[13px]"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {place.city ? `${place.city}, ${place.country}` : place.country}
                  </span>
                  <span className="font-mono tabular-nums text-accent">{place.n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-[13px] text-paper-soft">
              Nobody is on the {siteId ? 'site' : 'sites'} right now.
            </p>
          )}
        </Panel>
      </PanelGrid>

      {/* The ranking is the account's sites against the live counts, so it is
          drawn once both have answered. Deciding whether to draw it at all from
          a site list that has not landed is what left the card out of the
          section for the first second of every visit and then dropped it in. */}
      {!siteId && (loading || liveLoading || perSite.length > 1) && (
        <Panel title="By Site" aside="reading right now" busy={loading || liveLoading}>
          <RankedList
            rows={perSite}
            nameOf={row => row.name}
            valueOf={row => row.live}
            formatValue={fullCount}
            empty="No sites are reporting yet."
            markOf={row => <SiteIcon host={row.name} name={row.name} />}
            loading={loading || liveLoading}
          />
        </Panel>
      )}
    </ConsolePage>
  )
}
