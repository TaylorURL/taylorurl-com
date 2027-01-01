import { useMemo } from 'react'
import { WaveChart } from '../../../../components/charts/WaveChart'
import { BigFigure } from '../../../../components/console/BigFigure'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { Panel } from '../../../../components/console/Panel'
import { RankedList } from '../../../../components/console/RankedList'
import { SkeletonBar } from '../../../../components/console/SkeletonBar'
import { Track } from '../../../../components/console/Track'
import { SERIES, SERIES_REST } from '../../../../constants/console/ConsoleTokenConstants'
import { money, paidByMonth } from '../../../../utils/console/MoneyUtility'

const SHOWN = 12
const NAMED = 4

const whole = cents => money(cents, { cents: false })

/** What renews, what has come in, and what is owed. */
export function MoneyFigures({ clients, payments, totals, loading }) {
  const months = useMemo(() => paidByMonth(payments).slice(-SHOWN), [payments])
  const monthly = totals.monthlyCents ?? 0
  const paying = totals.paying ?? 0
  const held = totals.clients ?? 0
  const collected = totals.collectedCents ?? 0
  const open = totals.openCents ?? 0
  const troubled = totals.troubled ?? 0
  const owing = clients.filter(one => one.openCents > 0).length

  const ranked = useMemo(() => {
    const top = clients
      .filter(one => one.monthlyCents > 0)
      .sort((a, b) => b.monthlyCents - a.monthlyCents)
    const rest = top.slice(NAMED)
    return [
      ...top.slice(0, NAMED).map((one, at) => ({
        key: one.key,
        name: one.business || one.name || one.email,
        value: one.monthlyCents,
        text: whole(one.monthlyCents),
        ...SERIES[at],
      })),
      ...(rest.length
        ? [
            {
              key: 'rest',
              name: `The other ${rest.length}`,
              value: rest.reduce((sum, one) => sum + one.monthlyCents, 0),
              text: whole(rest.reduce((sum, one) => sum + one.monthlyCents, 0)),
              ...SERIES_REST,
            },
          ]
        : []),
    ]
  }, [clients])

  return (
    <ConsolePage>
      <Panel color="green" span={4} title="Renews every month" busy={loading}>
        <div className="mt-1">
          <BigFigure value={whole(monthly)} loading={loading} />
        </div>
        <p className="mb-5 mt-4 text-[17px]">
          {loading ? (
            <SkeletonBar className="w-48" />
          ) : held ? (
            `${paying} of ${held} clients pay every month`
          ) : (
            'No clients on file yet'
          )}
        </p>
        {held > 0 && <Track share={(paying / held) * 100} />}
        {monthly > 0 && (
          <p className="console-card-foot">
            {whole(monthly * 12)} a year at this rate, with a yearly fee counted as a twelfth of
            itself.
          </p>
        )}
      </Panel>

      <Panel color="blue" span={5} title="Collected so far" className="console-lede" busy={loading}>
        <div className="mt-1">
          <BigFigure value={whole(collected)} loading={loading} />
        </div>
        <p className="mt-4 text-[17px]">
          {loading ? (
            <SkeletonBar className="w-56" />
          ) : months.length ? (
            `${whole(months.at(-1).value)} of it in ${months.at(-1).name}`
          ) : (
            'Nothing has come in yet'
          )}
        </p>
        {!loading && (
          <WaveChart
            points={months.map(month => ({
              key: month.key,
              value: month.value,
              text: `${month.name}: ${whole(month.value)}`,
            }))}
          />
        )}
      </Panel>

      <Panel
        color={open || troubled ? 'yellow' : undefined}
        span={3}
        title="Still owed"
        busy={loading}
      >
        <div className="mt-1">
          <BigFigure value={whole(open)} loading={loading} />
        </div>
        <p className="mt-4 text-[17px]">
          {loading ? (
            <SkeletonBar className="w-32" />
          ) : owing ? (
            `${owing} ${owing === 1 ? 'client owes' : 'clients owe'}`
          ) : (
            'Nobody owes anything'
          )}
        </p>
        {!loading && held > 0 && (
          <p className="console-card-foot">
            {troubled
              ? `${troubled} of ${held} clients need${troubled === 1 ? 's' : ''} a look`
              : `All ${held} clients are in order`}
          </p>
        )}
      </Panel>

      {(loading || ranked.length > 0) && (
        <Panel title="Who it comes from" aside="a month">
          <RankedList rows={ranked} loading={loading} empty="Nothing renews yet." waiting={4} />
        </Panel>
      )}
    </ConsolePage>
  )
}
