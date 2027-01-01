import { useMemo, useState } from 'react'
import { useSession } from '@hooks/sessions/useSession'
import { usePaymentsFeed } from '@hooks/console/usePaymentsFeed'
import { formatInstant } from '@lib/utils/time/ZoneUtility.js'
import { Avatar } from '../../../../components/console/Avatar'
import { Badge } from '../../../../components/console/Badge'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { PageHead } from '../../../../components/console/PageHead'
import { PillTabs } from '../../../../components/console/PillTabs'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { useViewKey } from '../../../../hooks/console/useViewKey'
import { money } from '../../../../utils/console/MoneyUtility'
import { MoneyFigures } from '../../parts/money/MoneyFigures'

// Read-only on purpose: the endpoint has no verb that can void, refund, cancel or charge.

const VIEWS = [
  { key: 'subscribers', label: 'Clients' },
  { key: 'payments', label: 'Payments' },
]

// Stripe stamps the instant money moved, so a late Sunday payment in Texas stays on Sunday, not UTC Monday.
function day(seconds) {
  if (!seconds) return null
  return formatInstant(new Date(seconds * 1000), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function fee(arrangement) {
  if (!arrangement) return 'Nothing recurring'
  if (!arrangement.cents) return 'Amount unknown'
  const every =
    arrangement.every > 1 ? `${arrangement.every} ${arrangement.interval}s` : arrangement.interval
  return `${money(arrangement.cents)} a ${every}`
}

// "By Hand" is not "Active": nothing renews it automatically.
function standing(arrangement) {
  if (!arrangement) return { label: 'None', tone: 'plain' }
  if (arrangement.status === 'hand') return { label: 'By Hand', tone: 'warn' }
  if (arrangement.lapsed) return { label: 'Lapsed', tone: 'bad' }
  if (arrangement.status === 'canceled') return { label: 'Cancelled', tone: 'bad' }
  if (arrangement.status === 'past_due' || arrangement.status === 'unpaid')
    return { label: 'Past Due', tone: 'bad' }
  if (arrangement.status === 'trialing') return { label: 'Trial', tone: 'accent' }
  if (arrangement.status === 'active') return { label: 'Active', tone: 'good' }
  return { label: arrangement.status, tone: 'plain' }
}

const KIND_LABEL = {
  setup: 'Up front',
  monthly: 'Monthly',
  yearly: 'Yearly',
  other: 'Other',
}

const nameOf = one => one.business || one.name || one.email || one.key

function ClientRow({ client }) {
  const state = standing(client.arrangement)
  const next = day(client.arrangement?.nextAt)
  const contact = [client.name !== nameOf(client) && client.name, client.email]
    .filter(Boolean)
    .join(', ')
  return (
    <li className="console-row tabular-nums [--row:50px_minmax(0,1fr)_auto] lg:[--row:50px_minmax(0,1.5fr)_minmax(0,1.1fr)_104px_minmax(0,0.9fr)]">
      <Avatar name={nameOf(client)} />
      <span>
        <b title={nameOf(client)}>{nameOf(client)}</b>
        <small title={contact}>{contact}</small>
      </span>
      <span className="col-start-2 lg:col-start-auto">
        <b>{fee(client.arrangement)}</b>
        <small>{next ? `Next charge ${next}` : 'No charge coming up'}</small>
      </span>
      <span className="col-start-3 row-start-1 justify-self-end lg:col-start-auto lg:row-start-auto lg:justify-self-start">
        <Badge tone={state.tone}>{state.label}</Badge>
      </span>
      <span className="is-end col-start-3 lg:col-start-auto">
        <b>{money(client.paidCents)}</b>
        <small>{client.setup ? `${money(client.setup.cents)} up front` : 'paid so far'}</small>
      </span>
      {client.troubles.map(trouble => (
        <p key={trouble.code} className="console-trouble">
          {trouble.note}
        </p>
      ))}
    </li>
  )
}

function Clients({ clients, loading, troubledOnly }) {
  if (loading) return <SkeletonRows rows={6} />
  if (!clients.length) {
    return (
      <p className="console-none">
        {troubledOnly ? 'Nothing needs attention.' : 'Nobody is paying for anything yet.'}
      </p>
    )
  }
  return (
    <>
      <ul className="console-rows">
        {clients.map(client => (
          <ClientRow key={client.key} client={client} />
        ))}
      </ul>
      <p className="px-2 text-[16px] text-paper-soft">
        A client billed by hand has no subscription behind them. Nothing renews it, so the month it
        is not sent is the month it is not paid.
      </p>
    </>
  )
}

function Payments({ payments, loading }) {
  if (loading) return <SkeletonRows rows={10} />
  if (!payments.length) return <p className="console-none">Nothing has been paid yet.</p>
  return (
    <>
      <ul className="console-rows">
        {payments.map(payment => (
          <li
            key={payment.id}
            className="console-row tabular-nums [--row:50px_minmax(0,1fr)_auto] lg:[--row:50px_minmax(0,1.2fr)_minmax(0,1.6fr)_128px_104px]"
          >
            <Avatar name={nameOf(payment)} />
            <span>
              <b title={nameOf(payment)}>{nameOf(payment)}</b>
              <small>{day(payment.at) ?? 'No date'}</small>
            </span>
            <span className="hidden lg:block">
              <span className="block font-semibold">
                {KIND_LABEL[payment.kind] || payment.kind}
              </span>
              <small title={payment.description}>{payment.description}</small>
            </span>
            <span className="hidden lg:block">
              <Badge tone={payment.status === 'paid' ? 'good' : 'warn'}>
                {payment.status === 'paid' ? 'Paid' : 'Outstanding'}
              </Badge>
            </span>
            <span className="is-end">
              <b>{money(payment.cents)}</b>
              <small className="lg:hidden">
                {payment.status === 'paid'
                  ? KIND_LABEL[payment.kind] || payment.kind
                  : 'Outstanding'}
              </small>
            </span>
          </li>
        ))}
      </ul>
      <p className="px-2 text-[16px] text-paper-soft">
        An invoice raised and then cancelled is not money and is not here. What is here is what was
        billed and either paid or still owed.
      </p>
    </>
  )
}

export default function PaymentsView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const { data, error, loading } = usePaymentsFeed({
    token,
    enabled: Boolean(token),
  })
  const [view, go] = useViewKey(VIEWS)
  const [troubledOnly, setTroubledOnly] = useState(false)

  const clients = useMemo(() => data?.clients || [], [data])
  const payments = useMemo(() => data?.payments || [], [data])
  const troubled = clients.filter(one => one.troubles.length)
  const counts = { subscribers: clients.length, payments: payments.length }

  const head = (
    <PageHead title="Money">
      {view === 'subscribers' && troubled.length > 0 && (
        <button
          type="button"
          className="console-pill"
          aria-pressed={troubledOnly}
          onClick={() => setTroubledOnly(one => !one)}
        >
          Needs Attention
        </button>
      )}
      <PillTabs
        views={VIEWS.map(one => ({ ...one, count: counts[one.key], loading }))}
        current={view}
        onPick={go}
        label="Money views"
      />
    </PageHead>
  )

  if (error && !data) {
    return (
      <>
        {head}
        <SectionNotice title="The Money Did Not Load">{error}</SectionNotice>
      </>
    )
  }

  return (
    <>
      {head}
      <ConsoleError>{error}</ConsoleError>
      {data && !data.complete && clients.length > 0 && (
        <ConsoleError>
          {[
            'Stripe holds more than was read in one pass, so these figures cover part of the account rather than all of it.',
          ]}
        </ConsoleError>
      )}
      <MoneyFigures
        clients={clients}
        payments={payments}
        totals={data?.totals || {}}
        loading={loading}
      />
      {view === 'subscribers' ? (
        <Clients
          clients={troubledOnly && troubled.length ? troubled : clients}
          loading={loading}
          troubledOnly={troubledOnly}
        />
      ) : (
        <Payments payments={payments} loading={loading} />
      )}
    </>
  )
}
