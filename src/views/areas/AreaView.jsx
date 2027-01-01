import './areas.css'
import { Fragment } from 'react'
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
import { asHeading, joinNames } from '@utils/portfolio/WorkUtility'
import { areaBySlug, workInTown, workNear } from '@utils/areas/AreaUtility'
import { townSlug } from '@utils/areas/TownSlugUtility'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { SERVICE_LINES } from '@constants/pages/ServiceConstants'
import { TRADES } from '@constants/towns-and-trades/TradeConstants'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'

// More than this many extra sites and the block reads as a directory, not proof.
const ALSO_LIMIT = 3

function Coverage({ places }) {
  return (
    <p>
      This page also covers{' '}
      {places.map((place, index) => (
        <Fragment key={place.name}>
          {index > 0 && (index === places.length - 1 ? ' and ' : ', ')}
          {place.to ? <Link to={place.to}>{place.name}</Link> : place.name}
        </Fragment>
      ))}
      .
    </p>
  )
}

export default function AreaView() {
  const { slug } = useParams()
  const area = areaBySlug(slug)

  if (!area) return <NotFoundView />

  const profile = area.profile
  const local = workInTown(area.name)
  const lead = local[0] || workNear(area)
  const alsoLocal = local.slice(1, 1 + ALSO_LIMIT)
  const opening = profile?.opening
  const reaching = PORTFOLIO_PROJECTS.find(project => project.slug === opening?.client)
  const shown = opening ? reaching || lead : lead
  const nearbyWork = opening && lead && lead !== shown ? [lead] : []
  const isHere = project => project.town === area.name
  // One entry has only a printed "Pasadena, Texas", so the town is read off that.
  // workNear picks by trade and speed, so the sentence says where, not how near.
  const leadTown = lead && (lead.town || lead.location?.split(',')[0])
  const trades = area.trades.map(id => TRADES.find(trade => trade.id === id)).filter(Boolean)
  const counties = profile?.local.counties || []
  const nearby = (profile?.local.nearby || []).map(name => {
    const town = areaBySlug(townSlug(name))
    return town && town.name !== area.name ? { name, to: `/areas/${town.slug}` } : { name }
  })
  const description =
    profile?.search ||
    `Custom websites for small businesses in ${area.name}, Texas. Design, build, hosting, and getting found on Google, built in Baytown.`

  const workTitle =
    profile?.work?.title || `Work already live in ${local.length ? area.name : leadTown}`
  const workBody =
    profile?.work?.description ||
    (leadTown
      ? `I built the site for ${lead.name} in ${leadTown}, and I still host it and look after it.`
      : lead?.description)

  return (
    <>
      <SEO
        title={`Web Design in ${area.name}, TX`}
        description={description}
        path={`/areas/${area.slug}`}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Service Areas', path: '/areas' },
            { name: area.name, path: `/areas/${area.slug}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            serviceType: 'Web design',
            name: `Website design in ${area.name}, Texas`,
            description,
            url: `${SITE_URL}/areas/${area.slug}`,
            provider: { '@id': BUSINESS_ID },
            areaServed: [
              {
                '@type': 'City',
                name: area.name,
                containedInPlace: counties.length
                  ? counties.map(county => ({
                      '@type': 'AdministrativeArea',
                      name: `${county} County`,
                      containedInPlace: { '@type': 'State', name: 'Texas' },
                    }))
                  : { '@type': 'State', name: 'Texas' },
              },
              ...nearby.map(place => ({ '@type': 'Place', name: place.name })),
            ],
          },
        ]}
      />

      <Opening
        title={`Websites for ${area.name} businesses.`}
        lead={
          profile?.lede ||
          `Custom sites for the shops, trades, restaurants, and independent pros working in ${area.name}, built and looked after from Baytown.`
        }
        actions={
          <>
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <PhoneLink place="intro" />
          </>
        }
      />

      {shown && (
        <Band>
          <ClientExample
            project={shown}
            title={asHeading(opening ? opening.title : workTitle)}
            body={opening ? opening.body : workBody}
            named={Boolean(opening) && !reaching}
          />
          {nearbyWork.length > 0 && (
            <div className="tu-wk-more">
              <h2 className="tu-h2">Sites I built nearby</h2>
              <ClientRows projects={nearbyWork} />
            </div>
          )}
          {alsoLocal.length > 0 && (
            <div className="tu-wk-more">
              <h2 className="tu-h2">
                More work in {alsoLocal.every(isHere) ? '' : 'and around '}
                {area.name}
              </h2>
              <ClientRows projects={alsoLocal} />
            </div>
          )}
        </Band>
      )}

      {profile && (
        <Band ground="pale" className="tu-wk-split">
          <h2 className="tu-h2">{asHeading(profile.local.title)}</h2>
          <div className="tu-wk-words">
            {profile.local.body.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {nearby.length > 0 && <Coverage places={nearby} />}
            <p>
              {area.name} is in {joinNames(counties)} {counties.length > 1 ? 'counties' : 'County'}.
            </p>
          </div>
        </Band>
      )}

      <Band>
        <h2 className="tu-h2 tu-town-heading">Common work around {area.name}</h2>
        <RuledList
          items={trades.map(trade => ({
            title: trade.name,
            detail: trade.needs[0],
            to: `/industries/${trade.id}`,
          }))}
        />
      </Band>

      <Band ground="pale" className="tu-wk-split">
        <div>
          <h2 className="tu-h2">What I build in {area.name}</h2>
          {profile && <p>{profile.close}</p>}
        </div>
        <RuledList
          items={[
            ...SERVICE_LINES.map(service => ({ title: service.name, to: service.path })),
            { title: 'All Services', to: '/services' },
          ]}
        />
      </Band>

      <Closing text={`Hi Trenton. My business is in ${area.name} and I need a website.`} />
    </>
  )
}
