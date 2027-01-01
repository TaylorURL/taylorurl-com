import { useMemo, useState } from 'react'
import { useSession } from '@hooks/sessions/useSession'
import { usePaymentsFeed } from '@hooks/console/usePaymentsFeed'
import { formatInstant } from '@lib/utils/time/ZoneUtility.js'
import { Area } from '../../../../components/console/Area'
import { Badge } from '../../../../components/console/Badge'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { EmptyRow } from '../../../../components/console/EmptyRow'
import { Panel } from '../../../../components/console/Panel'
import { PanelBody } from '../../../../components/console/PanelBody'
import { PanelFoot } from '../../../../components/console/PanelFoot'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { ViewNav } from '../../../../components/console/ViewNav'
import { Figures } from '../../parts/Figures'
import { useViewKey } from '../../../../hooks/console/useViewKey'

// Read-only on purpose: the endpoint has no verb that can void, refund, cancel or charge.

const VIEWS = [
  { key: 'subscribers', label: 'Subscribers' },
  { key: 'payments', label: 'Payments' },
]

// On a phone a client is one cell holding the fee and the standing; the rest arrive as there is room.
const HIDE_SM = 'hidden sm:table-cell'
const HIDE_LG = 'hidden lg:table-cell'
const HIDE_XL = 'hidden xl:table-cell'
// Gives its room to the two columns that arrive at 1024px, and returns at 1280px.
const ADDRESS = 'hidden sm:table-cell lg:hidden xl:table-cell'

function money(cents, { cents: showCents = true } = {}) {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return '—'
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  })}`
}

// Stripe stamps the instant money moved, so a late Sunday payment in Texas stays on Sunday, not UTC Monday.
function day(seconds) {
  if (!seconds) return '—'
  return formatInstant(new Date(seconds * 1000), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function fee(arrangement) {
  if (!arrangement) return 'Nothing recurring'
  if (!arrangement.cents) return 'Amount unknown'
  const every = arrangement.every > 1 ? `${arrangement.every} ` : ''
  return `${money(arrangement.cents)} / ${every}${arrangement.interval}`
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
  setup: 'Up Front',
  monthly: 'Monthly',
  yearly: 'Yearly',
  other: 'Other',
}

// The face's even figures come with wide commas and stops, so those are set at their own width.
function Sum({ text }) {
  return text.split(/([,.])/).map((piece, at) =>
    at % 2 ? (
      <span key={at} className="normal-nums">
        {piece}
      </span>
    ) : (
      piece
    )
  )
}

function ClientRow({ client }) {
  const state = standing(client.arrangement)
  return (
    <>
      <tr className="align-top">
        <td>
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-semibold">
              {client.business || client.name || client.email}
            </span>
            <span className="sm:hidden">
              <Badge tone={state.tone}>{state.label}</Badge>
            </span>
          </span>
          {client.name && client.business && client.name !== client.business && (
            <span className="text-paper-faint block truncate text-[14px]">{client.name}</span>
          )}
          {client.email && (
            <span className="hidden truncate text-[14px] text-paper-soft lg:block xl:hidden">
              {client.email}
            </span>
          )}
          <span className="mt-0.5 block sm:hidden">
            {fee(client.arrangement)}
            {client.setup ? `, ${money(client.setup.cents)} up front` : ''}
          </span>
        </td>
        <td className={ADDRESS}>
          <span className="block truncate text-[15px] text-paper-soft">{client.email}</span>
        </td>
        <td className={HIDE_SM}>{fee(client.arrangement)}</td>
        <td className={HIDE_SM}>
          <Badge tone={state.tone}>{state.label}</Badge>
        </td>
        <td className={`${HIDE_SM} is-end`}>
          <Sum text={money(client.setup?.cents ?? null)} />
        </td>
        <td className={`${HIDE_LG}`}>{day(client.arrangement?.nextAt)}</td>
        <td className={`${HIDE_LG} is-end font-semibold`}>
          <Sum text={money(client.paidCents)} />
        </td>
      </tr>
      {client.troubles.map(trouble => (
        <tr key={trouble.code} className="console-table-more">
          <td colSpan={7}>
            <p className="console-trouble">{trouble.note}</p>
          </td>
        </tr>
      ))}
    </>
  )
}

function Subscribers({ clients, loading, area }) {
  return (
    <Panel
      title="Subscribers"
      area={area}
      aside={<span>{loading ? '' : `${clients.length} in the record`}</span>}
    >
      <PanelBody>
        <table className="console-table tabular-nums">
          <thead>
            <tr>
              {/* The widths fill the row at each size: a trouble line spans all seven columns, so any
                  width left over would go to the hidden ones. */}
              <th className="w-full sm:w-[27%] lg:w-[25%] xl:w-[21%]">Client</th>
              <th className={`${ADDRESS} w-[24%] xl:w-[18%]`}>Address</th>
              <th className={`${HIDE_SM} w-[18%] xl:w-[14%]`}>Pays</th>
              <th className={`${HIDE_SM} w-[16%] lg:w-[15%] xl:w-[12%]`}>Standing</th>
              <th className={`${HIDE_SM} is-end w-[15%] lg:w-[13%] xl:w-[11%]`}>Up Front</th>
              <th className={`${HIDE_LG} w-[14%] xl:w-[12%]`}>Next Charge</th>
              <th className={`${HIDE_LG} is-end w-[15%] xl:w-[12%]`}>Paid To Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows
                cols={['', ADDRESS, HIDE_SM, HIDE_SM, HIDE_SM, HIDE_LG, HIDE_LG]}
                rows={6}
              />
            ) : clients.length ? (
              clients.map(client => <ClientRow key={client.key} client={client} />)
            ) : (
              <EmptyRow cols={7}>Nobody is paying for anything yet.</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
      <PanelFoot>
        A client billed by hand has no subscription behind them. Nothing renews it, so the month it
        is not sent is the month it is not paid.
      </PanelFoot>
    </Panel>
  )
}

function Payments({ payments, loading, area }) {
  return (
    <Panel
      title="Payments"
      area={area}
      aside={<span>{loading ? '' : `${payments.length} in the record`}</span>}
    >
      <PanelBody>
        <table className="console-table tabular-nums">
          <thead>
            <tr>
              <th className="w-[7.25rem]">Date</th>
              <th className="sm:w-[24%]">Client</th>
              <th className={HIDE_SM}>For</th>
              <th className={`${HIDE_XL} w-[30%]`}>Lines</th>
              <th className="is-end w-[6.5rem]">Amount</th>
              <th className={`${HIDE_SM} w-[8.5rem]`}>State</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={['', '', HIDE_SM, HIDE_XL, '', HIDE_SM]} rows={10} />
            ) : payments.length ? (
              payments.map(payment => (
                <tr key={payment.id} className="align-top">
                  <td className="whitespace-nowrap">{day(payment.at)}</td>
                  <td>
                    <span className="block truncate">
                      {payment.business || payment.name || payment.key}
                    </span>
                    <span className="text-paper-faint block text-[14px] sm:hidden">
                      {KIND_LABEL[payment.kind] || payment.kind}
                      {payment.status !== 'paid' && (
                        <b className="block font-semibold text-[color:var(--warn)]">Outstanding</b>
                      )}
                    </span>
                  </td>
                  <td className={HIDE_SM}>
                    <Badge tone={payment.kind === 'setup' ? 'accent' : 'plain'}>
                      {KIND_LABEL[payment.kind] || payment.kind}
                    </Badge>
                  </td>
                  <td className={HIDE_XL}>
                    <span className="block truncate text-[15px] text-paper-soft">
                      {payment.description}
                    </span>
                  </td>
                  <td className="is-end font-semibold">
                    <Sum text={money(payment.cents)} />
                  </td>
                  <td className={HIDE_SM}>
                    <Badge tone={payment.status === 'paid' ? 'good' : 'warn'}>
                      {payment.status === 'paid' ? 'Paid' : 'Outstanding'}
                    </Badge>
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow cols={6}>Nothing has been paid yet.</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
      <PanelFoot>
        An invoice raised and then cancelled is not money and is not here. What is here is what was
        billed and either paid or still owed.
      </PanelFoot>
    </Panel>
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
  const totals = useMemo(() => data?.totals || {}, [data])

  const paymentFigures = useMemo(() => {
    const monthly = totals.monthlyCents ?? 0
    const paying = totals.paying ?? 0
    const held = totals.clients ?? 0
    const collected = totals.collectedCents ?? 0
    const open = totals.openCents ?? 0
    const troubled = totals.troubled ?? 0

    const months = new Map()
    for (const one of payments) {
      if (one.status !== 'paid' || !one.at) continue
      const when = new Date(one.at * 1000)
      const key = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}`
      months.set(key, (months.get(key) || 0) + (one.cents || 0))
    }
    const run = [...months.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([key, cents]) => ({
        // The key is a calendar month, not an instant, so read and write it in UTC; a UTC build
        // server would otherwise label the bar with the previous month.
        at: new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', {
          timeZone: 'UTC',
          month: 'short',
        }),
        value: cents,
        text: money(cents, { cents: false }),
      }))

    const top = [...clients]
      .filter(one => one.monthlyCents > 0)
      .sort((a, b) => b.monthlyCents - a.monthlyCents)
    const lead = top.slice(0, 4)
    const tail = top.slice(4).reduce((sum, one) => sum + one.monthlyCents, 0)
    const owed = clients.filter(one => one.openCents > 0).length

    return [
      {
        key: 'monthly',
        label: 'Monthly Recurring',
        gloss: 'Every yearly fee counted as a twelfth of itself.',
        value: money(monthly, { cents: false }),
        caption: paying ? `${paying} on a live arrangement` : null,
        tone: 'good',
        loading,
        facts: [
          [String(paying), paying === 1 ? 'paying client' : 'paying clients'],
          paying
            ? [money(Math.round(monthly / paying), { cents: false }), 'each, on average']
            : null,
          [money(monthly * 12, { cents: false }), 'a year at this rate'],
        ].filter(Boolean),
        room: lead.length
          ? {
              kind: 'parts',
              parts: [
                ...lead.map(one => ({
                  label: one.business || one.name,
                  value: one.monthlyCents,
                  text: money(one.monthlyCents, { cents: false }),
                  tone: 'good',
                })),
                tail
                  ? {
                      label: `${top.length - lead.length} others`,
                      value: tail,
                      text: money(tail, { cents: false }),
                    }
                  : null,
              ].filter(Boolean),
            }
          : null,
      },
      {
        key: 'paying',
        label: 'Paying',
        gloss: 'Clients on a live arrangement, against every client on file.',
        value: loading ? '' : `${paying} / ${held}`,
        caption: held ? `${Math.max(0, held - paying)} with nothing recurring` : null,
        loading,
        room: held
          ? {
              kind: 'progress',
              at: paying,
              of: held,
              note: `${paying} of ${held} pay every month`,
            }
          : null,
      },
      {
        key: 'collected',
        label: 'Collected',
        gloss: 'Everything Stripe has received, all time.',
        value: money(collected, { cents: false }),
        caption: run.length ? `${run.length} months with money in them` : null,
        loading,
        facts: run.length
          ? [
              [run[run.length - 1].text, 'this month'],
              [money(Math.round(collected / run.length), { cents: false }), 'a month, on average'],
            ]
          : [],
        room: run.length > 1 ? { kind: 'series', points: run } : null,
      },
      {
        key: 'open',
        label: 'Outstanding',
        gloss: 'Billed and not yet paid.',
        value: money(open, { cents: false }),
        caption: owed ? `${owed} ${owed === 1 ? 'client owes' : 'clients owe'}` : 'nothing is owed',
        tone: open ? 'warn' : 'plain',
        loading,
        room:
          open || collected
            ? {
                kind: 'parts',
                parts: [
                  {
                    key: 'open',
                    label: 'Outstanding',
                    value: open,
                    text: money(open, { cents: false }),
                    tone: 'warn',
                  },
                  {
                    key: 'collected',
                    label: 'Collected',
                    value: collected,
                    text: money(collected, { cents: false }),
                    tone: 'good',
                  },
                ],
              }
            : null,
      },
      {
        key: 'troubled',
        label: 'Needs Attention',
        gloss: 'Arrangements with something wrong on them.',
        value: loading ? '' : String(troubled),
        caption: held ? `of ${held} arrangements` : null,
        tone: troubled ? 'warn' : 'good',
        urgent: troubled > 0,
        loading,
        room: held
          ? {
              kind: 'progress',
              at: troubled,
              of: held,
              note: troubled
                ? `${troubled} of ${held} arrangements want looking at`
                : `all ${held} arrangements are in order`,
            }
          : null,
      },
    ]
  }, [clients, loading, payments, totals])

  const shown = troubledOnly ? clients.filter(one => one.troubles.length) : clients

  if (error && !data) return <SectionNotice>{error}</SectionNotice>

  return (
    <ConsolePage areas={['stats', 'views', 'work']} rows="auto auto minmax(0,1fr)">
      <Area area="stats" spaced>
        <ConsoleError>{error}</ConsoleError>

        {data && !data.complete && (
          <SectionNotice title="Part of the Account">
            Stripe holds more than was read in one pass, so these figures cover part of the account
            rather than all of it.
          </SectionNotice>
        )}

        <Figures figures={paymentFigures} pinned="monthly" busy={loading} />
      </Area>

      <Area area="views">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <ViewNav
            views={[
              { key: 'subscribers', label: 'Subscribers', count: clients.length, loading },
              { key: 'payments', label: 'Payments', count: payments.length, loading },
            ]}
            current={view}
            onPick={go}
            label="Payments views"
          />
          {view === 'subscribers' && (
            <button
              type="button"
              className="console-quiet is-small order-first sm:order-none"
              aria-pressed={troubledOnly}
              onClick={() => setTroubledOnly(one => !one)}
            >
              {troubledOnly ? 'Show Everyone' : 'Only What Needs Attention'}
            </button>
          )}
        </div>
      </Area>

      {view === 'subscribers' ? (
        <Subscribers area="work" clients={shown} loading={loading} />
      ) : (
        <Payments area="work" payments={payments} loading={loading} />
      )}
    </ConsolePage>
  )
}
