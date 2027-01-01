import './industries.css'
import { Link } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { detailOf, studyHref } from '@utils/portfolio/WorkUtility'
import { COMPANY_PHONE, START_LINK } from '@constants/navigation/NavigationConstants'
import { TRADES } from '@constants/towns-and-trades/TradeConstants'
import { groupsWith } from '@utils/trades/IndustryUtility'
import { AREAS } from '@constants/towns-and-trades/AreaConstants'
import { portfolioProofFor } from '@utils/portfolio/PortfolioUtility'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import TradeScene from './parts/TradeScene'

const DESCRIPTION =
  'Website work by trade around Baytown and Houston. What each kind of site has to do, the software it runs beside, and the local work already live.'

// The pictures under the title, left to right. A narrower window drops them from the end.
const STRIP = ['roofing', 'printing', 'towing', 'restaurant', 'auto-repair', 'law-firm']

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

      <Band className="tu-trades-top">
        <h1>Websites built around your trade.</h1>
        <div>
          <p>
            Each trade has a page: what the site has to do, the software it runs beside, and the
            work already live nearby.
          </p>
          <div className="tu-acts">
            <CallLink place="intro" kind="fill">
              Call {COMPANY_PHONE}
            </CallLink>
            <ActionLink to={START_LINK.to} kind="text">
              {START_LINK.label}
            </ActionLink>
          </div>
        </div>
      </Band>
      <div className="tu-trades-strip">
        {STRIP.map(id => (
          <TradeScene key={id} trade={id} />
        ))}
      </div>

      {groups.map((group, index) => {
        const live = group.trades.flatMap(trade =>
          portfolioProofFor(trade.id).filter(project => project.kind === 'client')
        )
        return (
          <Band
            key={group.id}
            id={group.id}
            ground={index % 2 ? 'pale' : 'white'}
            className={`tu-trades-group ${live.length || group.trades.length < 5 ? '' : 'is-long'}`.trim()}
          >
            <div className="tu-trades-about">
              <h2>{group.name}</h2>
              <p>{group.summary}</p>
              {live.length > 0 && (
                <Link to={studyHref(live[0])}>
                  <ClientShot project={live[0]} sizes="(min-width: 1000px) 34vw, 100vw" />
                  <span>
                    <b>{live[0].name}</b> {detailOf(live[0])}
                  </span>
                </Link>
              )}
            </div>
            <ul className="tu-trades-list">
              {group.trades.map(trade => {
                const client = portfolioProofFor(trade.id).find(
                  project => project.kind === 'client'
                )
                return (
                  <li key={trade.id}>
                    <Link to={`/industries/${trade.id}`}>
                      <TradeScene trade={trade.id} />
                      <span>
                        <b>{trade.name}</b>
                        <span>{trade.needs[0]}</span>
                        {client && <em>Live: {client.name}</em>}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Band>
        )
      })}

      <Band ground="navy" id="industries-towns" className="tu-trade-towns">
        <h2>Towns these sites get built for</h2>
        <ul>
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
