import { useEffect, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useConsole } from '../lib/context'
import { Sparkline } from '../../analytics/charts'
import { fullCount, percent } from '../../analytics/lib/format'
import { recalledRows, rememberRows } from '../lib/rowMemory'
import { ConsolePage, EmptyRow, Metric, Panel, PanelFoot, SkeletonRows } from '../ui'
import { SiteIcon } from '../SiteIcon'
import { CELL, CHART_HEIGHT, MONO_LABEL, QUIET, ROW_HEIGHT, TH } from '../lib/tokens'

const REMEMBERED = 'taylorurl_console_sites'

/** Where one site stands against the rest of the account, in this window. */
function standing({ scoped, sites }) {
  const byViews = [...sites].sort((a, b) => b.pageviews - a.pageviews)
  const rank = byViews.findIndex(row => row.site_id === scoped.site_id) + 1
  const views = sites.reduce((sum, row) => sum + (row.pageviews || 0), 0)
  const visitors = sites.reduce((sum, row) => sum + (row.visitors || 0), 0)

  return [
    {
      label: 'Rank',
      value: `${rank} of ${sites.length}`,
      note: 'by views in this window',
    },
    {
      label: 'Share of Views',
      value: percent(views ? (scoped.pageviews / views) * 100 : 0),
      note: `${fullCount(scoped.pageviews)} of ${fullCount(views)}`,
    },
    {
      label: 'Share of Visitors',
      value: percent(visitors ? (scoped.visitors / visitors) * 100 : 0),
      note: `${fullCount(scoped.visitors)} of ${fullCount(visitors)}`,
    },
  ]
}

/**
 * The section has two readings, and the scope chooser under the heading decides
 * which one is drawn.
 *
 * Across the account it is every site side by side over one window, which is the
 * comparison the section exists for. Scoped to one it is that site's place in
 * the same comparison - where it ranks, what share of the account's reading it
 * carries, and the shape of its window - because a table of fourteen rows with
 * one of them relevant is not a narrower answer, it is the same answer with the
 * reader doing the finding.
 *
 * What the scoped card does not carry is the site's own totals. Those are the
 * strip above it, already scoped by the same chooser, and a card repeating them
 * is the section saying nothing twice.
 *
 * A site is named by its hostname here as it is everywhere else, so the row
 * carries the icon the site itself serves: a reader looking for one site among
 * fourteen finds its mark before they have read a word of the column. The
 * columns are held to shares of the table rather than sized to the longest
 * hostname in the account, which is what keeps the figures from drifting apart
 * as sites are added.
 */
export default function SitesPage() {
  const { inScope, liveSites, loading, pickSite, scoped, siteId, sites, unreachable, windowLabel } =
    useConsole()
  const body = useRef(null)
  // On a first visit there is no remembered shape, and the live feed answers
  // well before the windowed one - so its site count is the best guess going.
  const skeletonRows = recalledRows(REMEMBERED, liveSites.length || 3, ROW_HEIGHT.sites)

  useEffect(() => {
    if (!loading) rememberRows(REMEMBERED, body.current)
  }, [loading, sites])

  // Branching on the id rather than on the row keeps the card in place while
  // the window's figures are still landing. Waiting for the row would draw the
  // table's placeholder first and swap it for a card the moment it arrived,
  // which is the section changing shape under a reader who has not moved.
  if (siteId) {
    // Rank and share are readings of a set. An account holding one site has no
    // set, and "1 of 1" over "100%" is a card stating that arithmetic works.
    const peers = inScope.length > 1
    const readings = scoped && peers ? standing({ scoped, sites }) : []
    const origins = scoped?.origins || []

    return (
      <ConsolePage>
        <Panel
          title={peers ? 'Where It Stands' : scoped?.name || 'This Site'}
          aside={windowLabel}
          busy={loading || !scoped}
        >
          {scoped ? (
            <div className="px-4 pt-4">
              <Sparkline series={scoped.series} height={CHART_HEIGHT.trend} />
            </div>
          ) : (
            <div
              className="mx-4 mt-4 animate-pulse rounded bg-paper-soft/10"
              style={{ height: CHART_HEIGHT.trend }}
              aria-hidden="true"
            />
          )}

          {readings.length ? (
            <dl>
              {readings.map(reading => (
                <Metric
                  key={reading.label}
                  label={reading.label}
                  value={reading.value}
                  caption={reading.note}
                />
              ))}
            </dl>
          ) : (
            <p className="px-5 py-6 text-center text-[13px] text-paper-soft">
              {scoped ? 'The only site on this account.' : 'Reading this window.'}
            </p>
          )}

          <PanelFoot>
            <span className="flex min-w-0 flex-1 items-center gap-2">
              {scoped && <SiteIcon host={scoped.name} name={scoped.name} />}
              <span className={`${MONO_LABEL} text-paper-faint min-w-0 truncate`}>
                {origins.length ? origins.join(' · ') : scoped?.name}
              </span>
            </span>
            {peers && (
              <button type="button" className={QUIET} onClick={() => pickSite(null)}>
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                Compare Every Site
              </button>
            )}
          </PanelFoot>
        </Panel>
      </ConsolePage>
    )
  }

  return (
    <ConsolePage>
      <Panel
        title="Sites"
        aside={
          inScope.length === sites.length
            ? `${sites.length} tracked`
            : `${inScope.length} of ${sites.length}`
        }
        loading={loading}
      >
        <div className="overflow-x-auto">
          <table
            className="w-full min-w-[620px] table-fixed border-collapse text-[13px]"
            aria-busy={loading}
          >
            <thead>
              <tr>
                <th scope="col" className={`${TH} w-[32%]`}>
                  Site
                </th>
                <th scope="col" className={`${TH} w-[20%]`}>
                  Trend
                </th>
                <th scope="col" className={`${TH} w-[16%] text-right`}>
                  Views
                </th>
                <th scope="col" className={`${TH} w-[16%] text-right`}>
                  Visitors
                </th>
                <th scope="col" className={`${TH} w-[16%] text-right`}>
                  Now
                </th>
              </tr>
            </thead>
            <tbody ref={body}>
              {loading ? (
                <SkeletonRows
                  cols={5}
                  rows={skeletonRows.rows}
                  height={skeletonRows.height}
                  lastHeight={skeletonRows.lastHeight}
                />
              ) : unreachable ? (
                <EmptyRow cols={5}>
                  The traffic figures are not answering. Trying again every few seconds.
                </EmptyRow>
              ) : inScope.length ? (
                inScope.map(row => (
                  <tr
                    key={row.site_id}
                    tabIndex={0}
                    title={row.name}
                    className="border-hair-paper cursor-pointer touch-manipulation border-t transition-colors hover:bg-[color:var(--console-row-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent active:bg-[color:var(--paper-hairline-strong)]"
                    onClick={() => pickSite(row.site_id)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        pickSite(row.site_id)
                      }
                    }}
                  >
                    <td className={`${CELL} font-medium`}>
                      <span className="flex items-center gap-2">
                        <SiteIcon host={row.name} name={row.name} />
                        <span className="truncate">{row.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-1.5">
                      <Sparkline series={row.series} />
                    </td>
                    <td className={`${CELL} text-right font-mono tabular-nums`}>
                      {fullCount(row.pageviews)}
                    </td>
                    <td className={`${CELL} text-right font-mono tabular-nums text-paper-soft`}>
                      {fullCount(row.visitors)}
                    </td>
                    <td
                      className={`${CELL} text-right font-mono tabular-nums ${row.live ? 'text-accent' : 'text-paper-faint'}`}
                    >
                      {row.live}
                    </td>
                  </tr>
                ))
              ) : (
                <EmptyRow cols={5}>No sites are reporting yet.</EmptyRow>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </ConsolePage>
  )
}
