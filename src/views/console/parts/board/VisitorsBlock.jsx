import { useConsole } from '@hooks/console/useConsole'
import { WaveChart } from '../../../../components/charts/WaveChart'
import { BigFigure } from '../../../../components/console/BigFigure'
import { Panel } from '../../../../components/console/Panel'
import { Segmented } from '../../../../components/console/Segmented'
import { SkeletonBar } from '../../../../components/console/SkeletonBar'
import {
  bucketTitle,
  compactCount,
  fullCount,
} from '../../../../utils/analytics/AnalyticsFormatUtility'

const WINDOWS = [
  { value: 1, label: 'Day', spoken: 'Last 24 hours', title: 'Last 24 hours' },
  { value: 7, label: 'Week', spoken: 'Last 7 days', title: 'This week', before: 'the week before' },
  {
    value: 30,
    label: 'Month',
    spoken: 'Last 30 days',
    title: 'Last 30 days',
    before: 'the 30 days before',
  },
  { value: 90, label: '90 Days', spoken: 'Last 90 days', title: 'Last 90 days' },
]

// Past this a count is too long for the block at its size, so it shortens.
const LONGEST = 9999

/** How many people came, and how the pages they opened compare with the stretch before. */
export function VisitorsBlock({ series, grain, change }) {
  const { days, setDays, loading, totals } = useConsole()
  const span = WINDOWS.find(one => one.value === days) ?? WINDOWS[1]
  const visitors = totals?.visitors || 0
  const pages = totals?.pageviews || 0
  const compared =
    change === null || !span.before
      ? null
      : change
        ? `${fullCount(Math.abs(change))} ${change > 0 ? 'more' : 'fewer'} than ${span.before}`
        : `the same as ${span.before}`

  return (
    <Panel color="blue" span={5} className="console-lede" busy={loading}>
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="text-[21px] font-bold tracking-[-0.02em]">{span.title}</h2>
        <Segmented options={WINDOWS} value={days} onPick={setDays} label="Period" />
      </header>
      <div className="mt-6">
        <BigFigure
          value={visitors > LONGEST ? compactCount(visitors) : fullCount(visitors)}
          size="xl"
          loading={loading}
        />
      </div>
      <p className="console-lede-line">
        {loading ? (
          <SkeletonBar className="w-64 max-w-full" />
        ) : visitors ? (
          <>
            {visitors === 1 ? 'person' : 'people'}, who opened {fullCount(pages)}{' '}
            {pages === 1 ? 'page' : 'pages'}
            {compared && <span className="block">{compared}</span>}
          </>
        ) : (
          'people so far. Nobody has visited in this stretch.'
        )}
      </p>
      {!loading && visitors > 0 && (
        <WaveChart
          points={series.map(point => ({
            key: point.bucket,
            value: point.sessions || 0,
            text: `${bucketTitle(point.bucket, grain)}: ${fullCount(point.sessions)} visits`,
          }))}
        />
      )}
    </Panel>
  )
}
