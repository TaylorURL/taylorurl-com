import './industries.css'
import '@components/portfolio/client-work.css'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import { PhoneLink } from '@components/site/PhoneLink'
import { studyHref, whatAndWhere } from '@utils/portfolio/WorkUtility'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { TRADES } from '@constants/towns-and-trades/TradeConstants'
import { groupsWith } from '@utils/trades/IndustryUtility'
import { AREAS } from '@constants/towns-and-trades/AreaConstants'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { portfolioProofFor } from '@utils/portfolio/PortfolioUtility'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'

const DESCRIPTION =
  'Website work by trade around Baytown and Houston. What each kind of site has to do, the software it works with, and the local work already live.'

const clientsOf = trade => portfolioProofFor(trade.id).filter(project => project.kind === 'client')

export default function IndustriesView() {
  const groups = groupsWith(TRADES)
  const listed = groups.flatMap(group => group.trades)

  return (
    <>
      <SEO
        title="Websites by Industry in Baytown, TX"
        description={DESCRIPTION}
        path="/industries"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Industries', path: '/industries' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Websites by industry',
            url: `${SITE_URL}/industries`,
            description: DESCRIPTION,
            about: { '@id': BUSINESS_ID },
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: listed.map((trade, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: `${trade.name} websites`,
                url: `${SITE_URL}/industries/${trade.id}`,
              })),
            },
          },
        ]}
      />

      <Opening
        title="Websites built around your trade."
        lead="Each trade has its own page: what the site has to do, the software it works with, and the work already live nearby."
        actions={
          <>
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <PhoneLink place="intro" />
          </>
        }
      />

      {groups.map((group, index) => {
        const live =
          group.trades.flatMap(clientsOf)[0] ??
          PORTFOLIO_PROJECTS.find(project => project.slug === group.picture)
        return (
          <Band
            key={group.id}
            id={group.id}
            ground={index % 2 ? 'pale' : 'white'}
            className="tu-wk-split"
          >
            <div>
              <h2 className="tu-h2">{group.name}</h2>
              <p>{group.summary}</p>
              {live && (
                <Link to={studyHref(live)} className="tu-wk-shot tu-trades-live">
                  <ClientShot project={live} sizes="(min-width: 900px) 490px, 100vw" />
                  <span>
                    <b>{live.name}</b> {whatAndWhere(live)}
                  </span>
                </Link>
              )}
            </div>
            <ul className="tu-trades-list">
              {group.trades.map(trade => {
                const [client] = clientsOf(trade)
                return (
                  <li key={trade.id}>
                    <Link to={`/industries/${trade.id}`}>
                      <b className="tu-h3">{trade.name}</b>
                      <span>{trade.needs[0]}</span>
                      {client && <em>Live: {client.name}</em>}
                      <ArrowRight strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Band>
        )
      })}

      <Band ground="pale" id="industries-towns">
        <h2 className="tu-h2 tu-trade-heading">Towns these sites get built for</h2>
        <ul className="tu-wk-names">
          {AREAS.map(area => (
            <li key={area.slug}>
              <Link to={`/areas/${area.slug}`}>{area.name}</Link>
            </li>
          ))}
        </ul>
      </Band>

      <Closing text="Hi Trenton. I run a small business and I need a website." />
    </>
  )
}
