import './industries.css'
import '@components/portfolio/client-work.css'
import { Link, useParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import NotFoundView from '@views/errors/NotFoundView'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import { PhoneLink } from '@components/site/PhoneLink'
import { RuledList } from '@components/site/RuledList'
import { ClientExample } from '@components/portfolio/ClientExample'
import { ClientRows } from '@components/portfolio/ClientRows'
import { LAUNCH_FACTS } from '@constants/portfolio/LaunchFactConstants'
import { asHeading, sentenceCase, studyHref } from '@utils/portfolio/WorkUtility'
import { START_LINK } from '@constants/navigation/NavigationConstants'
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
  const tools = toolsForTrade(trade)
  const also = projectsOf(alsoLive(trade.id))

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

      <Opening
        title={copy.heroTitle}
        lead={copy.heroDescription}
        actions={
          <>
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <PhoneLink place="intro" />
          </>
        }
      />

      <Band className="tu-wk-split">
        <div>
          <h2 className="tu-h2">{asHeading(copy.needsTitle)}</h2>
          <p>{copy.needsDescription}</p>
        </div>
        <div className="tu-trade-needs">
          <h3 className="tu-h3">What {trade.who}’s site has to do</h3>
          <ul>
            {trade.needs.map(need => (
              <li key={need}>{need}</li>
            ))}
          </ul>
        </div>
      </Band>

      <Band ground="pale">
        <ClientExample
          project={lead}
          named={!lead.trades.includes(trade.id)}
          title={asHeading(copy.workTitle)}
          body={copy.workDescription}
        />
        {more.length > 0 && (
          <div className="tu-wk-more">
            <h2 className="tu-h2">Also live</h2>
            <ClientRows projects={more} />
          </div>
        )}
        {also.length > 0 && (
          <ul className="tu-wk-names">
            {also.map(project => (
              <li key={project.slug}>
                <Link to={studyHref(project)}>{project.name}</Link>
              </li>
            ))}
          </ul>
        )}
      </Band>

      <Band className="tu-wk-split">
        <div>
          <h2 className="tu-h2">{asHeading(copy.buildTitle)}</h2>
          <p>{copy.buildDescription}</p>
        </div>
        <ul className="tu-wk-list">
          {copy.build.map(item => (
            <li key={item.title}>
              <h3 className="tu-h3">{sentenceCase(item.title)}</h3>
              <p>{item.body}</p>
            </li>
          ))}
        </ul>
      </Band>

      <Band ground="pale" className="tu-wk-split">
        <div>
          <h2 className="tu-h2">Does it work with {tools[0].name}?</h2>
          <h3 className="tu-h3">{copy.toolsTitle}</h3>
          <p>{copy.toolsDescription}</p>
        </div>
        <div>
          <ul className="tu-trade-tools">
            {tools.map(({ id, name, mark: Mark, wordmark }) => (
              <li key={id} className={wordmark ? 'is-wordmark' : undefined}>
                {Mark && <Mark aria-hidden="true" />}
                <span className={wordmark ? 'sr-only' : undefined}>{name}</span>
              </li>
            ))}
          </ul>
          <p className="tu-trade-note">{TOOL_NOTE}</p>
        </div>
      </Band>

      <Band className="tu-wk-split">
        <div>
          <h2 className="tu-h2">I run {trade.who}. How do I get a website?</h2>
          <p>{copy.ctaDescription}</p>
        </div>
        <RuledList
          items={LAUNCH_FACTS.map(({ label, value }) => ({ title: label, detail: value }))}
        />
      </Band>

      <Band ground="pale" className="tu-wk-split">
        <div>
          <h2 className="tu-h2">{leading} sites, town by town</h2>
          <p>{copy.townsDescription}</p>
        </div>
        <ul className="tu-wk-names">
          {townsFor(trade).map(area => (
            <li key={area.slug}>
              <Link to={`/areas/${area.slug}`}>{area.name}</Link>
            </li>
          ))}
        </ul>
      </Band>

      <Closing text={`Hi Trenton. I run ${trade.who} and I need a website.`} />
    </>
  )
}
