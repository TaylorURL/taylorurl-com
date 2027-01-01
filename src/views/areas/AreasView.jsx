import './areas.css'
import { Link } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { MoreLink } from '@components/site/MoreLink'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import { PhoneLink } from '@components/site/PhoneLink'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { AREAS } from '@constants/towns-and-trades/AreaConstants'
import { clientsIn } from '@utils/areas/AreaUtility'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { TRADES } from '@constants/towns-and-trades/TradeConstants'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'

const DESCRIPTION =
  'Towns around Baytown and Houston where I build and look after small business websites, with a page for each one showing the work already live there.'

// More trades than this and the row stops reading as a summary.
const TRADES_ON_ROW = 3

function Town({ town }) {
  const [first] = town.clients
  return (
    <li>
      {first && (
        <Link to={studyHref(first)} className="tu-town-shot" tabIndex={-1} aria-hidden="true">
          <ClientShot project={first} sizes="240px" />
        </Link>
      )}
      <h3 className="tu-h3">
        <Link to={`/areas/${town.slug}`}>{town.name}</Link>
      </h3>
      <div>
        {first && (
          <p className="tu-town-live">
            {town.clients.map(project => (
              <Link key={project.slug} to={studyHref(project)}>
                {project.name}
              </Link>
            ))}
          </p>
        )}
        <p>{town.trades.map(trade => trade.name).join(', ')}</p>
      </div>
    </li>
  )
}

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

      <Opening
        title="The towns I build websites in."
        lead="Work runs from Baytown outward, up SH 146 into Liberty County, along the ship channel, out to Lake Houston, and down the bay to Galveston."
        actions={
          <>
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <PhoneLink place="intro" />
          </>
        }
      />

      <div id="areas-towns">
        <Band>
          <h2 className="tu-h2 tu-town-heading">Towns with a site live</h2>
          <ul className="tu-towns">
            {towns
              .filter(town => town.clients.length > 0)
              .map(town => (
                <Town key={town.slug} town={town} />
              ))}
          </ul>
          <MoreLink to="/portfolio">See All Work</MoreLink>
        </Band>
        <Band ground="pale">
          <h2 className="tu-h2 tu-town-heading">More towns I build in</h2>
          <ul className="tu-towns">
            {towns
              .filter(town => town.clients.length === 0)
              .map(town => (
                <Town key={town.slug} town={town} />
              ))}
          </ul>
        </Band>
      </div>

      <Closing text="Hi Trenton. I run a business near Baytown and I need a website." />
    </>
  )
}
