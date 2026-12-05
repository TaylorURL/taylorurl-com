import { useEffect, useRef, useState } from 'react'
import Seo from '@components/Seo'
import { useToast } from '@hooks/useToast'
import { BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo'
import { isValidEmail } from '@utils/validation'
import { openCheckout, checkoutErrorMessage } from '@data/startCheckout'
import { PRICE_OFFERS } from '@data/pricing'
import { EMAIL_PROVIDERS, toolsForTrade, tradeById } from '@data/trades'
import { PORTFOLIO_PROJECTS, portfolioProofFor } from '@data/portfolio'
import StepFlow from './start/StepFlow'
import Introduction from './start/Introduction'
import TradeGrid from './start/TradeGrid'
import WorkSection from './start/WorkSection'
import { SOMETHING_DIFFERENT } from './start/DesignChoice'
import LookSection from './start/LookSection'
import { EMPTY_LOOK, FEEL_LIMIT, lookSummary } from './start/lib/look'
import { recalledStart, rememberStart } from './start/lib/memory'
import EmailSection from './start/EmailSection'
import PriceSection from './start/PriceSection'
import PaySection from './start/PaySection'

const EMPTY_BUY = { businessName: '', email: '', website: '' }

/**
 * The design wall for a trade: the client sites built for it first, then the
 * rest of the work in portfolio order.
 */
function designOptionsFor(matches) {
  return [...matches, ...PORTFOLIO_PROJECTS.filter(project => !matches.includes(project))]
}

/** How the designs taken off the wall read in the inquiry. */
function designSummary(designs) {
  if (designs.includes(SOMETHING_DIFFERENT)) return 'None of these, drawn from scratch'
  const names = PORTFOLIO_PROJECTS.filter(project => designs.includes(project.url)).map(
    project => project.name
  )
  return names.join(', ') || 'Not chosen'
}

/**
 * The configurator.
 *
 * One route, one frame. Five steps run through it in place: the trade, the
 * work and the designs that go with it, the look a first draft is drawn from,
 * the price, and the payment that starts the build. The frame holds its
 * position while they cross it, so a visitor answering the last question is
 * looking where they answered the first.
 *
 * Each answer rewrites what follows it. A different trade means different
 * work, different software, and designs picked off the shop before it, so
 * those come off with the trade rather than travelling to a business they were
 * never picked for. The look belongs to the business rather than to its trade,
 * so it survives the change.
 *
 * The route is prerendered, so the opening step renders without a browser and
 * the steps behind it come from state that starts empty. What has been picked
 * is written down as it is picked and read back on the next mount, so a reload
 * or a mistaken back gesture costs the place in the flow rather than the whole
 * configuration. What is typed into the payment form is never written down.
 *
 * The payment carries the configuration. Every answer travels to Stripe as the
 * brief, so nothing chosen with a control has to be typed again, and the build
 * opens under the address the card was used with rather than waiting on a
 * conversation to reach it.
 */
export default function Start() {
  const toast = useToast()
  const [tradeId, setTradeId] = useState(null)
  const [designs, setDesigns] = useState([])
  const [look, setLook] = useState(EMPTY_LOOK)
  const [chosenTools, setChosenTools] = useState([])
  const [provider, setProvider] = useState(null)
  const [buy, setBuy] = useState(EMPTY_BUY)
  const [buyStatus, setBuyStatus] = useState('idle')
  const [buyFault, setBuyFault] = useState(null)
  const [step, setStep] = useState(0)
  const [resumeAt, setResumeAt] = useState(null)
  const restored = useRef(false)

  // The configuration a previous visit left behind. It is read after the first
  // paint rather than into the initial state, because the route is prerendered
  // and the markup the browser is handed was drawn without a store to read.
  useEffect(() => {
    const held = recalledStart()
    if (held) {
      setTradeId(held.tradeId)
      setDesigns(held.designs)
      // The limit holds on the way back in too. What comes out of a store is
      // whatever was put in it, and the rule is the state's rather than the
      // step's.
      setLook({ ...held.look, feels: held.look.feels.slice(0, FEEL_LIMIT) })
      setChosenTools(held.chosenTools)
      setProvider(held.provider)
      // The place is taken here as well as handed to the frame, so the first
      // write back does not record a step of zero in the moment between the
      // answers landing and the frame moving to meet them.
      setStep(held.step)
      if (held.step > 0) setResumeAt(held.step)
    }
    restored.current = true
  }, [])

  // Written down as it is made, and never before the restore has had its turn:
  // an empty first render reaching the store would erase what it was about to
  // read back.
  useEffect(() => {
    if (!restored.current) return
    rememberStart({ tradeId, designs, look, chosenTools, provider, step })
  }, [tradeId, designs, look, chosenTools, provider, step])

  const trade = tradeById(tradeId)
  const tools = toolsForTrade(trade)
  const matches = portfolioProofFor(tradeId)
  const chosenToolNames = tools.filter(tool => chosenTools.includes(tool.id)).map(tool => tool.name)
  const providerName = EMAIL_PROVIDERS.find(option => option.id === provider)?.name

  const summary = [
    { label: 'Business Type', value: trade?.name || 'Not chosen' },
    { label: 'Designs You Like', value: designSummary(designs) },
    ...lookSummary(look),
    { label: 'Tools in Use', value: chosenToolNames.join(', ') || 'None ticked' },
    { label: 'Business Email', value: providerName || 'Not chosen' },
  ]

  // A trade change rewrites the work on offer, so the designs picked off the
  // old trade's wall and the software ticked for the old shop both come off
  // rather than travelling to a business that never ran them.
  const handleTrade = id => {
    setTradeId(id)
    setDesigns([])
    setChosenTools([])
  }

  // Wanting none of the wall and wanting several of it are different answers,
  // so each clears the other.
  const handleToggleDesign = value => {
    setDesigns(current => {
      if (value === SOMETHING_DIFFERENT) return current.includes(value) ? [] : [value]
      const picks = current.filter(held => held !== SOMETHING_DIFFERENT)
      return picks.includes(value) ? picks.filter(held => held !== value) : [...picks, value]
    })
  }

  // The limit is held here as well as drawn in the step, so the answer a
  // fourth tap would carry is refused at the state rather than only in the UI.
  const handleToggleFeel = id => {
    setLook(current => {
      if (current.feels.includes(id)) {
        return { ...current, feels: current.feels.filter(held => held !== id) }
      }
      if (current.feels.length >= FEEL_LIMIT) return current
      return { ...current, feels: [...current.feels, id] }
    })
  }

  const handleLookChoice = (key, id) => setLook(current => ({ ...current, [key]: id }))

  const handleNotesChange = event => {
    const { value } = event.target
    setLook(current => ({ ...current, notes: value }))
  }

  const handleToggleTool = id => {
    setChosenTools(current =>
      current.includes(id) ? current.filter(held => held !== id) : [...current, id]
    )
  }

  // A field being worked on is no longer the field that was refused, so the
  // fault comes off as soon as it is being answered rather than waiting for the
  // next send to say so.
  const handleBuyChange = event => {
    const { name, value } = event.target
    setBuy(current => ({ ...current, [name]: value }))
    setBuyFault(current => (current?.field === name ? null : current))
  }

  /**
   * Hands the buyer to Stripe.
   *
   * The status is not put back on success, because success is the page being
   * replaced: clearing it would light the button up again for the moment the
   * browser takes to leave, which reads as the payment having failed.
   */
  const handleBuySubmit = async event => {
    event.preventDefault()
    if (buyStatus === 'submitting') return

    if (!isValidEmail(buy.email)) {
      const fault = { field: 'email', fault: 'That email address does not look right.' }
      setBuyFault(fault)
      toast(fault.fault, 'error')
      document.getElementById('start-buy-email')?.focus()
      return
    }

    setBuyFault(null)
    setBuyStatus('submitting')

    try {
      const page = await openCheckout({
        email: buy.email,
        businessName: buy.businessName,
        website: buy.website,
        // The same rows the enquiry path has always carried. A buyer who pays
        // answered every one of these screens too, and used to arrive at the
        // build with nothing but an address and a business name.
        brief: summary,
      })
      window.location.assign(page)
    } catch (error) {
      setBuyStatus('idle')
      toast(checkoutErrorMessage(error), 'error')
    }
  }

  const steps = [
    {
      id: 'trade',
      label: 'Business Type',
      eyebrow: 'Your Trade',
      title: 'What type of business do you have?',
      description: 'Pick the closest one. Everything after it is written for it.',
      answered: Boolean(trade),
      content: (
        <div className="flex flex-col gap-10">
          <Introduction />
          <TradeGrid selected={tradeId} labelledBy="trade-title" onSelect={handleTrade} />
        </div>
      ),
    },
    {
      id: 'work',
      label: 'The Work',
      eyebrow: 'The Work',
      title: 'Work already live. Yours starts from what you pick.',
      description: 'Pick every design you like. What they have in common is where yours starts.',
      meta: trade ? <span className="chip chip-accent">{trade.name}</span> : null,
      answered: designs.length > 0,
      content: trade ? (
        <WorkSection
          trade={trade}
          lead={matches[0] || null}
          designOptions={designOptionsFor(matches)}
          designs={designs}
          onToggleDesign={handleToggleDesign}
          tools={tools}
          chosenTools={chosenTools}
          onToggleTool={handleToggleTool}
        />
      ) : null,
    },
    {
      id: 'look',
      label: 'The Look',
      eyebrow: 'The Look',
      title: 'How yours should look and read.',
      description:
        'The first draft is drawn from these answers. None of it is locked, and all of it can change once we talk.',
      answered: true,
      content: (
        <LookSection
          look={look}
          onToggleFeel={handleToggleFeel}
          onChoose={handleLookChoice}
          onNotesChange={handleNotesChange}
        />
      ),
    },
    {
      id: 'price',
      label: 'What It Costs',
      eyebrow: 'The Price',
      title: 'One price to build it. One price to run it.',
      description:
        'You pay for the build once. The monthly covers everything the site needs after that.',
      answered: true,
      content: (
        <div className="flex flex-col gap-16">
          <PriceSection />
          <EmailSection provider={provider} onSelect={setProvider} />
        </div>
      ),
    },
    {
      id: 'pay',
      label: 'Start the Build',
      eyebrow: 'Payment',
      title: 'Pay for the build and the work starts.',
      description:
        'Everything you have picked comes with the payment, so the only fields left are the ones a receipt needs.',
      answered: true,
      content: (
        <PaySection
          buy={buy}
          status={buyStatus}
          fault={buyFault}
          summary={summary}
          onChange={handleBuyChange}
          onSubmit={handleBuySubmit}
        />
      ),
    },
  ]

  return (
    <div>
      <Seo
        title="Start Your Small Business Website"
        description="Pick your trade and see the work already live, the software the site runs beside, business email, and the price: from $1,000 up front and $99 a month."
        path="/start"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Start', path: '/start' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            '@id': `${SITE_URL}/start#offer`,
            serviceType: 'Web design, hosting, and maintenance',
            name: 'Small business website, built and looked after',
            provider: { '@id': BUSINESS_ID },
            offers: PRICE_OFFERS,
          },
        ]}
      />

      {/* The configurator is the page. A hero above it said what the steps
          were about to say and put a screen of type between the reader and the
          one control they came to use, so the first step is what they land
          on. */}
      <StepFlow steps={steps} atTop resumeAt={resumeAt} onStep={setStep} />
    </div>
  )
}
