import { useConsole } from '../lib/context'
import { fullCount } from '../../analytics/lib/format'
import { ConsolePage, Metric, Panel, PanelGrid, RankedList, SkeletonRows } from '../ui'
import { CELL, TH } from '../lib/tokens'

// What the collector calls an arrival that carried no referrer. It is one row
// of the same ranking as every named source, and it is almost always the
// largest, so the split between it and everything else is the first thing the
// section has to answer.
const DIRECT = 'direct'

/** Where visitors arrived from, and which campaign carried them. */
export default function SourcesPage() {
  const { detail, loading } = useConsole()

  const referrers = detail?.referrers || []
  const campaigns = detail?.campaigns || []

  // Every share on this section is taken against the sum of the ranking rather
  // than against the window's session total: the two are counted at different
  // ends of the collector and differ by a few sessions, which is invisible in a
  // total and reads as an arithmetic error in a column of percentages.
  const arrivals = referrers.reduce((total, row) => total + row.sessions, 0)
  const direct = referrers.find(row => String(row.source).toLowerCase() === DIRECT)
  const directSessions = direct?.sessions || 0
  const share = value => (arrivals ? `${Math.round((value / arrivals) * 100)}%` : '—')

  return (
    <ConsolePage>
      <PanelGrid>
        <Panel title="Where From" aside="sessions">
          <RankedList
            rows={referrers}
            nameOf={row => row.source}
            valueOf={row => row.sessions}
            formatValue={fullCount}
            empty="No arrivals recorded in this window."
            loading={loading}
          />
        </Panel>

        {/* The two cards on this side are read in order — how the traffic
            divides, then the handful of links that were tagged — and each keeps
            the height of what it holds rather than half of the ranking's. */}
        <div className="grid content-start gap-4">
          {/* The card states sessions and one count of sources, so it carries
              no unit in its head: a head reading "sessions" over a row that
              answers "how many places" is wrong about a third of what it
              covers. */}
          <Panel title="Arrivals" loading={loading}>
            <dl>
              <Metric
                label="Direct"
                value={fullCount(directSessions)}
                caption={share(directSessions)}
                loading={loading}
              />
              <Metric
                label="Referred"
                value={fullCount(arrivals - directSessions)}
                caption={share(arrivals - directSessions)}
                loading={loading}
              />
              <Metric
                label="Sources"
                value={fullCount(direct ? referrers.length - 1 : referrers.length)}
                loading={loading}
              />
            </dl>
          </Panel>

          <Panel title="Campaigns" aside="from utm tags">
            {loading || campaigns.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] table-fixed border-collapse text-[13px]">
                  <thead>
                    <tr>
                      <th scope="col" className={`${TH} w-[30%]`}>
                        Source
                      </th>
                      <th scope="col" className={`${TH} w-[26%]`}>
                        Medium
                      </th>
                      <th scope="col" className={`${TH} w-[26%]`}>
                        Campaign
                      </th>
                      <th scope="col" className={`${TH} w-[18%] text-right`}>
                        Sessions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && <SkeletonRows cols={4} rows={4} />}
                    {campaigns.map(row => (
                      <tr
                        key={`${row.source}-${row.medium}-${row.campaign}`}
                        className="border-hair-paper border-t"
                      >
                        <td className={CELL} title={row.source || undefined}>
                          <span className="block truncate">{row.source || '—'}</span>
                        </td>
                        <td className={`${CELL} text-paper-soft`} title={row.medium || undefined}>
                          <span className="block truncate">{row.medium || '—'}</span>
                        </td>
                        <td className={`${CELL} text-paper-soft`} title={row.campaign || undefined}>
                          <span className="block truncate">{row.campaign || '—'}</span>
                        </td>
                        <td className={`${CELL} text-right font-mono tabular-nums`}>
                          {fullCount(row.sessions)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 py-10 text-center text-[13px] text-paper-soft">
                No tagged links have been followed in this window.
              </p>
            )}
          </Panel>
        </div>
      </PanelGrid>
    </ConsolePage>
  )
}
