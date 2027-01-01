import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
import { COMPANY_PHONE } from '@constants/navigation/NavigationConstants'
import {
  agencyTotals,
  billingWord,
  money,
  PROPOSAL_KEY,
  savingsOf,
  totals,
} from '@utils/checkout/ProposalUtility'
import { payProposal, readProposal } from '@services/checkout/ProposalPayService'
import './PayView.css'

function longDate(iso) {
  const [year, month, day] = String(iso || '')
    .split('-')
    .map(Number)
  if (!year || !month || !day) return ''
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

// The agency price sits in grey under the name and is worded as theirs, so nobody mistakes it for this price.
function Line({ line, control }) {
  return (
    <div className="tu-pay-line">
      {control}
      <div>
        <b>{line.name}</b>
        <span>
          {billingWord(line)}
          {line.extra ? ` · ${line.extra}` : ''}
        </span>
        {line.agency !== null && line.agency !== undefined && (
          <span>
            Other agencies charge about {money(line.agency)}
            {line.agencySetup ? ` plus ${money(line.agencySetup)} setup` : ''}
          </span>
        )}
      </div>
      <b>{money(line.cents)}</b>
    </div>
  )
}

function Sums({ rows }) {
  return rows.map(([label, cents]) => (
    <p key={label} className="tu-pay-sum">
      <span>{label}</span>
      <span>{money(cents)}</span>
    </p>
  ))
}

// Returns nothing when there is no saving.
function Saving({ saved }) {
  const first = saved?.first > 0
  const after = saved?.after > 0
  if (!first && !after) return null
  return (
    <p className="tu-pay-saving">
      With TaylorURL you save{' '}
      {first && (
        <>
          <b>{money(saved.first)}</b> the first year
        </>
      )}
      {first && after && ' and '}
      {after && (
        <>
          <b>{money(saved.after)}</b> {first ? 'every year after' : 'every year after the first'}
        </>
      )}
      , compared with a typical agency.
    </p>
  )
}

function Notice({ heading, body }) {
  return (
    <Band className="tu-pay is-notice">
      <h1>{heading}</h1>
      {body && <p className="tu-pay-lead">{body}</p>}
      <div className="tu-acts">
        <CallLink kind="fill" place="pay">{`Call ${COMPANY_PHONE}`}</CallLink>
        <ActionLink to="/" kind="line">
          Return to Home
        </ActionLink>
      </div>
    </Band>
  )
}

// Pay sends only the ticked names; the server reads prices from the profile.
// The key is in the query string because unknown paths are not routed to the app, so the page is one prebuilt address.
export default function PayView() {
  const [params] = useSearchParams()
  const key = params.get('p') || ''
  const [sheet, setSheet] = useState(null)
  const [state, setState] = useState('reading')
  const [failure, setFailure] = useState('')
  const [ticked, setTicked] = useState(() => new Set())
  const [paying, setPaying] = useState(false)
  const [payFailure, setPayFailure] = useState('')
  const asked = useRef(null)

  useEffect(() => {
    if (asked.current === key) return
    asked.current = key
    if (!PROPOSAL_KEY.test(key)) {
      setState('missing')
      return
    }
    setState('reading')
    readProposal(key)
      .then(read => {
        setSheet(read)
        setState(read ? read.state : 'missing')
      })
      .catch(cause => {
        setFailure(cause.message)
        setState('failed')
      })
  }, [key])

  // Back from checkout can restore this page from memory with the button still held.
  useEffect(() => {
    const restored = event => {
      if (event.persisted) setPaying(false)
    }
    window.addEventListener('pageshow', restored)
    return () => window.removeEventListener('pageshow', restored)
  }, [])

  const chosen = useMemo(
    () => (sheet ? sheet.addons.filter(addon => ticked.has(addon.name)) : []),
    [sheet, ticked]
  )
  const sums = useMemo(() => (sheet ? totals([...sheet.items, ...chosen]) : null), [sheet, chosen])
  const theirs = useMemo(
    () => (sheet ? agencyTotals([...sheet.items, ...chosen]) : null),
    [sheet, chosen]
  )
  const saved = useMemo(
    () => (sheet ? savingsOf([...sheet.items, ...chosen]) : null),
    [sheet, chosen]
  )

  const toggle = name =>
    setTicked(held => {
      const next = new Set(held)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })

  const pay = async () => {
    setPaying(true)
    setPayFailure('')
    try {
      window.location.assign(await payProposal(key, [...ticked]))
    } catch (cause) {
      setPayFailure(cause.message)
      setPaying(false)
    }
  }

  const seo = (
    <SEO
      title="Your Proposal"
      description="Choose add-ons and pay for a TaylorURL proposal."
      path="/pay"
      noIndex
    />
  )

  if (state === 'missing') {
    return (
      <>
        {seo}
        <Notice
          heading="This link doesn’t open a proposal."
          body="Scan the code on the sheet again, or call and I’ll send the link."
        />
      </>
    )
  }
  if (state === 'failed') {
    return (
      <>
        {seo}
        <Notice heading="This proposal couldn’t be opened." body={failure} />
      </>
    )
  }
  if (state === 'paid') {
    return (
      <>
        {seo}
        <Notice
          heading="This proposal is paid. Thank you."
          body={`Everything for ${sheet.client} is underway. Call with anything you need.`}
        />
      </>
    )
  }
  if (state === 'expired') {
    return (
      <>
        {seo}
        <Notice
          heading="These prices have run out."
          body={`They were good until ${longDate(sheet.goodUntil)}. Call and I’ll send a fresh proposal.`}
        />
      </>
    )
  }

  const reading = state === 'reading' || !sheet
  const longer = chosen.some(addon => addon.per === 'quarter' || addon.per === 'year')

  return (
    <>
      {seo}
      <Band className="tu-pay" aria-busy={reading}>
        <h1>{reading ? 'Opening your proposal…' : sheet.client}</h1>
        {!reading && (
          <>
            <p className="tu-pay-lead">
              Your proposal, with prices good until {longDate(sheet.goodUntil)}. Tick any add-ons
              you want, then pay securely with Stripe. Under each item is what other agencies charge
              for the same work, so you can see what you save; the price on the right is yours.
            </p>

            <h2>Included</h2>
            <div className="tu-pay-lines">
              {sheet.items.map(line => (
                <Line key={line.name} line={line} />
              ))}
            </div>

            {sheet.addons.length > 0 && (
              <fieldset>
                <legend>Optional add-ons</legend>
                <div className="tu-pay-lines">
                  {sheet.addons.map(addon => {
                    const id = `addon-${addon.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
                    return (
                      <label key={addon.name} htmlFor={id}>
                        <Line
                          line={addon}
                          control={
                            <input
                              id={id}
                              type="checkbox"
                              aria-label={`${addon.name}, ${billingWord(addon).toLowerCase()}, ${money(addon.cents)}`}
                              checked={ticked.has(addon.name)}
                              onChange={() => toggle(addon.name)}
                            />
                          }
                        />
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            )}

            <div className="tu-pay-due" aria-live="polite">
              <p className="tu-pay-today">
                <span>Due today</span>
                <b>{money(sums.today)}</b>
              </p>
              <Sums rows={sums.rows} />
              {theirs && (
                <div className="tu-pay-theirs">
                  <p>Other agencies charge</p>
                  <Sums rows={theirs} />
                  <p>
                    An estimate from published 2026 US agency pricing, for comparison. It is not
                    your price.
                  </p>
                </div>
              )}
              <Saving saved={saved} />
              <p className="tu-pay-terms">
                Today covers every one-time item and the first period of everything recurring. The
                Monthly Fee and monthly add-ons renew each month
                {longer ? '; quarterly and yearly add-ons renew on their own schedule' : ''}. Sales
                tax, if any, is added at checkout.
              </p>
              <button
                type="button"
                onClick={pay}
                disabled={paying}
                className="tu-act is-fill disabled:cursor-wait disabled:opacity-70"
              >
                {paying ? 'Opening checkout…' : `Pay ${money(sums.today)}`}
              </button>
              {payFailure && (
                <p className="tu-pay-refused" role="alert">
                  {payFailure}
                </p>
              )}
            </div>
          </>
        )}
      </Band>
    </>
  )
}
