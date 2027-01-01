import './industries.css'
import { Link, useParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import NotFoundView from '@views/errors/NotFoundView'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
import { Closing } from '@components/site/Closing'
import { Question } from '@components/site/Question'
import { RuledList } from '@components/site/RuledList'
import { ClientExample, ClientRows } from '@components/portfolio/ClientExample'
import { LAUNCH_FACTS } from '@constants/portfolio/LaunchFactConstants'
import { asHeading, sentenceCase } from '@utils/portfolio/WorkUtility'
import { COMPANY_PHONE, START_LINK } from '@constants/navigation/NavigationConstants'
import { TOOL_NOTE } from '@constants/towns-and-trades/TradeConstants'
import { toolsForTrade, tradeById } from '@utils/trades/TradeUtility'
import { INDUSTRY_SLUGS } from '@constants/towns-and-trades/IndustryConstants'
import { industryCopyFor } from '@utils/trades/IndustryDetailUtility'
import { AREAS } from '@constants/towns-and-trades/AreaConstants'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { portfolioProofFor } from '@utils/portfolio/PortfolioUtility'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { alsoLive, nearestWork } from '@utils/trades/NearestWorkUtility'
import { exampleFor } from '@utils/trades/TradeExampleUtility'
import TradeExample from './parts/TradeExample'

/** A trade's name inside a sentence: "barber shop", but "HVAC" as it is. */
function inSentence(name) {
  return name === name.toUpperCase() ? name : name.toLowerCase()
}

// A trade that no town names gets all the towns.
function townsFor(trade) {
  const named = AREAS.filter(area => area.trades.includes(trade.id))
  return named.length ? named : AREAS
}

const projectsOf = slugs =>
  slugs.map(slug => PORTFOLIO_PROJECTS.find(project => project.slug === slug))

/** The client sites to show: this trade's own, or the nearest in shape. */
function workFor(trade) {
  const own = portfolioProofFor(trade.id)
  if (own.length) return own
  return projectsOf(nearestWork(trade.id))
}

// A slug no group names renders the not-found state rather than a half-built page.
export default function IndustryView() {
  const { slug } = useParams()
  const trade = INDUSTRY_SLUGS.includes(slug) ? tradeById(slug) : null
  const copy = trade ? industryCopyFor(trade.id) : null

  if (!trade || !copy) return <NotFoundView />

  const named = inSentence(trade.name)
  const leading = named.charAt(0).toUpperCase() + named.slice(1)
  const [lead, ...more] = workFor(trade)

  return (
    <>
      <SEO
        title={`${trade.name} Websites in Baytown, TX`}
        description={copy.metaDescription}
        path={`/industries/${trade.id}`}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Industries', path: '/industries' },
            { name: trade.name, path: `/industries/${trade.id}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            serviceType: `${trade.name} website design`,
            name: `${trade.name} websites`,
            description: copy.metaDescription,
            url: `${SITE_URL}/industries/${trade.id}`,
            provider: { '@id': BUSINESS_ID },
            audience: { '@type': 'BusinessAudience', name: trade.name },
            areaServed: AREAS.map(area => ({
              '@type': 'City',
              name: area.name,
              containedInPlace: { '@type': 'State', name: 'Texas' },
            })),
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: `${trade.name} website work`,
              itemListElement: [...trade.needs, ...copy.build.map(item => item.title)].map(
                need => ({
                  '@type': 'Offer',
                  itemOffered: { '@type': 'Service', name: need },
                })
              ),
            },
          },
        ]}
      />

      <Band ground="blue" className="tu-trade-top">
        <h1>{copy.heroTitle}</h1>
        <div className="tu-trade-say">
          <p>{copy.heroDescription}</p>
          <div className="tu-acts">
            <CallLink place="intro" kind="fill">
              Call {COMPANY_PHONE}
            </CallLink>
            <ActionLink to={START_LINK.to} kind="text">
              {START_LINK.label}
            </ActionLink>
          </div>
        </div>
        <TradeExample key={trade.id} trade={trade} />
      </Band>

      <Band className="tu-trade-pages">
        <div>
          <Answer as="h2" size="large">
            {asHeading(copy.needsTitle)}
          </Answer>
          <p>{copy.needsDescription}</p>
          <h3>{asHeading(copy.buildTitle)}</h3>
          <p>{copy.buildDescription}</p>
        </div>
        <ul>
          {copy.build.map(item => (
            <li key={item.title}>
              <b>{sentenceCase(item.title)}</b>
              <p>{item.body}</p>
            </li>
          ))}
        </ul>
      </Band>

      <ClientExample
        project={lead}
        named={!lead.trades.includes(trade.id)}
        title={asHeading(copy.workTitle)}
        body={copy.workDescription}
      />
      {more.length > 0 && (
        <ClientRows title="Also live" projects={more} named={projectsOf(alsoLive(trade.id))} />
      )}

      <Band ground="pale" className="tu-trade-tools">
        <Question>Does it work with {toolsForTrade(trade)[0].name}?</Question>
        <div className="tu-trade-answer">
          <Answer>{copy.toolsTitle}</Answer>
          <div>
            <p>{copy.toolsDescription}</p>
            <ul>
              {toolsForTrade(trade).map(({ id, name, mark: Mark, wordmark }) => (
                <li key={id} className={wordmark ? 'is-wordmark' : undefined}>
                  {Mark && <Mark aria-hidden="true" />}
                  <span className={wordmark ? 'sr-only' : undefined}>{name}</span>
                </li>
              ))}
            </ul>
            <p className="tu-trade-small">{TOOL_NOTE}</p>
          </div>
        </div>
      </Band>

      <Band className="tu-trade-start">
        <Question>
          <span>I run {exampleFor(trade.id).who}.</span> <span>How do I get a website?</span>
        </Question>
        <div className="tu-trade-answer">
          <Answer>{copy.ctaDescription}</Answer>
          <RuledList
            items={LAUNCH_FACTS.map(({ label, value }) => ({ title: label, detail: value }))}
          />
        </div>
      </Band>

      <Band ground="navy" className="tu-trade-towns">
        <h2>{leading} sites, town by town</h2>
        <p>{copy.townsDescription}</p>
        <ul>
          {townsFor(trade).map(area => (
            <li key={area.slug}>
              <Link to={`/areas/${area.slug}`}>{area.name}</Link>
            </li>
          ))}
        </ul>
      </Band>

      <Closing text={`Hi Trenton. I run ${exampleFor(trade.id).who} and I need a website.`} />
    </>
  )
}
