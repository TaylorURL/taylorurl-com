import { Gauge } from 'lucide-react'
import { BigFigure } from '../../../components/console/BigFigure'
import { ConsolePage } from '../../../components/console/ConsolePage'
import { Metric } from '../../../components/console/Metric'
import { Panel } from '../../../components/console/Panel'
import { Track } from '../../../components/console/Track'
import { CATEGORIES, METRICS, STRATEGIES } from '../../../constants/console/SpeedConstants'
import { band, measured, since } from '../../../utils/console/SpeedUtility'
import { SpeedScore } from './SpeedScore'

const COLOR = { good: 'green', warn: 'yellow', bad: 'red', plain: 'blue' }
const SAYS = { good: 'Fast', warn: 'Could be faster', bad: 'Slow', plain: 'Not measured yet' }

function latestOf(readings) {
  const stamps = STRATEGIES.map(strategy => readings?.[strategy.key]?.fetched_at).filter(Boolean)
  return stamps.length ? stamps.sort().at(-1) : null
}

/** One site's readings, a phone beside a computer. */
export function SpeedReading({ site, siteId, loading, measuring, measure }) {
  const readings = site?.readings
  const latest = latestOf(readings)
  const busy = measuring === siteId
  const address = readings?.mobile?.url || readings?.desktop?.url
  return (
    <ConsolePage>
      {STRATEGIES.map(strategy => {
        const reading = readings?.[strategy.key]
        const score = reading?.performance
        const tone = band(score)
        return (
          <Panel
            key={strategy.key}
            span={6}
            color={loading ? 'blue' : COLOR[tone]}
            busy={loading || busy}
          >
            <header className="flex items-center gap-3">
              <strategy.Icon className="h-7 w-7" strokeWidth={2.1} aria-hidden="true" />
              <h2 className="text-[21px] font-bold tracking-[-0.02em]">{strategy.label}</h2>
            </header>
            <div className="mt-6">
              <BigFigure value={score ?? '—'} size="xl" loading={loading} />
            </div>
            <p className="mb-5 mt-5 text-[19px] font-semibold">
              {loading ? ' ' : `${SAYS[tone]}${score === undefined ? '' : ', out of 100'}`}
            </p>
            <Track share={score ?? 0} />
            <p className="console-card-foot">{strategy.conditions}.</p>
          </Panel>
        )
      })}

      {STRATEGIES.map(strategy => {
        const reading = readings?.[strategy.key]
        return (
          <Panel key={strategy.key} span={6} title={`On a ${strategy.label.toLowerCase()}`}>
            <div className="mb-4 grid grid-cols-3 gap-2">
              {CATEGORIES.filter(category => category.key !== 'performance').map(category => (
                <div key={category.key} className="grid justify-items-start gap-2">
                  <SpeedScore value={reading?.[category.key]} loading={loading} />
                  <span className="text-[15px] leading-tight">{category.label}</span>
                </div>
              ))}
            </div>
            <dl>
              {METRICS.map(row => (
                <Metric
                  key={row.key}
                  label={row.label}
                  value={measured(reading?.[row.key], row.unit)}
                  loading={loading}
                />
              ))}
            </dl>
          </Panel>
        )
      })}

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="min-w-0 text-[17px]">
            {loading
              ? 'Reading the last measurement'
              : latest
                ? `Measured ${since(latest)}`
                : 'Not measured yet'}
            {address && <span className="block break-all text-paper-soft">{address}</span>}
          </p>
          <button
            type="button"
            className="console-button is-large"
            disabled={busy || loading}
            onClick={() => measure(siteId)}
          >
            <Gauge className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
            {busy ? 'Measuring' : 'Measure Again'}
          </button>
        </div>
      </Panel>
    </ConsolePage>
  )
}
