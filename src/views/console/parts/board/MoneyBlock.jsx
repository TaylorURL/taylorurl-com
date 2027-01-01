import { useMemo } from 'react'
import { useConsole } from '@hooks/console/useConsole'
import { BigFigure } from '../../../../components/console/BigFigure'
import { Panel } from '../../../../components/console/Panel'
import { Track } from '../../../../components/console/Track'
import { money, paidByMonth, thisMonth } from '../../../../utils/console/MoneyUtility'

/** What has come in this month, against what renews in one. */
export function MoneyBlock() {
  const { needs } = useConsole()
  const { payments, paymentsLoading } = needs
  const months = useMemo(() => paidByMonth(payments?.payments), [payments])
  const now = thisMonth(months)
  const before = months.filter(month => month.key < now.key).at(-1)
  const renews = payments?.totals?.monthlyCents ?? 0
  const open = payments?.totals?.openCents ?? 0
  const gone = !payments && !paymentsLoading

  return (
    <Panel color="green" span={3} title="Paid this month" busy={paymentsLoading}>
      <div className="mt-1">
        <BigFigure
          value={gone ? '—' : money(now.value, { cents: false })}
          loading={!payments && paymentsLoading}
        />
      </div>
      {gone ? (
        <p className="mt-4 text-[17px]">
          Stripe did not answer. It is asked again in a few minutes.
        </p>
      ) : payments ? (
        <>
          {renews > 0 && (
            <>
              <p className="mb-5 mt-4 text-[17px]">
                {money(renews, { cents: false })} renews every month
              </p>
              <Track share={(now.value / renews) * 100} />
            </>
          )}
          <p className="console-card-foot">
            {now.count} {now.count === 1 ? 'payment' : 'payments'}
            {open > 0 && `, ${money(open, { cents: false })} still owed`}
            {before && (
              <span className="block">
                {money(before.value, { cents: false })} came in during {before.name}
              </span>
            )}
          </p>
        </>
      ) : null}
    </Panel>
  )
}
