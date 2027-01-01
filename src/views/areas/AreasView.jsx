import './areas.css'
import { Link } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { AREAS } from '@constants/towns-and-trades/AreaConstants'
import { clientsIn } from '@utils/areas/AreaUtility'
import { COMPANY_PHONE } from '@constants/navigation/NavigationConstants'
import { TRADES } from '@constants/towns-and-trades/TradeConstants'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'

const DESCRIPTION =
  'Towns around Baytown and Houston where I build and look after small business websites, with a page for each one showing the work already live there.'

// More trades than this and the row stops reading as a summary.
const TRADES_ON_ROW = 3

export default function AreasView() {
  const towns = AREAS.map(area => ({
    ...area,
    clients: clientsIn(area.name),
    trades: area.trades
      .map(id => TRADES.find(trade => trade.id === id))
      .filter(Boolean)
      .slice(0, TRADES_ON_ROW),
  }))

  return (
    <>
      <SEO
        title="Service Areas: Baytown and Houston, TX"
        description={DESCRIPTION}
        path="/areas"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Service Areas', path: '/areas' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Service areas',
            url: `${SITE_URL}/areas`,
            description: DESCRIPTION,
            about: { '@id': BUSINESS_ID },
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: AREAS.map((area, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: `Web design in ${area.name}, Texas`,
                url: `${SITE_URL}/areas/${area.slug}`,
              })),
            },
          },
        ]}
      />

      <Band ground="navy" className="tu-towns">
        <h1>The towns I build websites in.</h1>
        <div className="tu-towns-say">
          <p>
            Work runs from Baytown outward, up SH 146 into Liberty County, along the ship channel,
            out to Lake Houston, and down the bay to Galveston.
          </p>
          <div className="tu-acts">
            <CallLink place="intro" kind="fill">
              Call {COMPANY_PHONE}
            </CallLink>
            <ActionLink to="/portfolio" kind="text">
              See All Work
            </ActionLink>
          </div>
        </div>
        <ul id="areas-towns">
          {towns.map(town => (
            <li key={town.slug} className={town.clients.length ? 'has-client' : ''}>
              <h2>
                <Link to={`/areas/${town.slug}`}>{town.name}</Link>
              </h2>
              <p>{town.trades.map(trade => trade.name).join(', ')}</p>
              {town.clients.length > 0 && (
                <>
                  <p className="tu-towns-live">
                    Live here:
                    {town.clients.map(project => (
                      <Link key={project.slug} to={studyHref(project)}>
                        {project.name}
                      </Link>
                    ))}
                  </p>
                  <ClientShot project={town.clients[0]} sizes="(min-width: 900px) 43vw, 100vw" />
                </>
              )}
            </li>
          ))}
        </ul>
      </Band>

      <Closing text="Hi Trenton. I run a business near Baytown and I need a website." />
    </>
  )
}
