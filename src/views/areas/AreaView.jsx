import './areas.css'
import { Fragment } from 'react'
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
import { asHeading, joinNames } from '@utils/portfolio/WorkUtility'
import { areaBySlug, workInTown, workNear } from '@utils/areas/AreaUtility'
import { townSlug } from '@utils/areas/TownSlugUtility'
import { COMPANY_PHONE, START_LINK } from '@constants/navigation/NavigationConstants'
import { SERVICE_LINES } from '@constants/pages/ServiceConstants'
import { TRADES } from '@constants/towns-and-trades/TradeConstants'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { widthOf } from '@utils/type/TextWidthUtility'
import TownOpening from './parts/TownOpening'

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

      <Band
        className={/[gjpqy]/.test(area.name) ? 'tu-town-top' : 'tu-town-top is-level'}
        style={{ '--town-ems': widthOf(area.name) }}
      >
        <h1>
          <span>Websites for</span> <b>{area.name}</b> <span>businesses.</span>
        </h1>
        <div className="tu-town-say">
          <p>
            {profile?.lede ||
              `Custom sites for the shops, trades, restaurants, and independent pros working in ${area.name}, built and looked after from Baytown.`}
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

      {opening ? (
        <TownOpening area={area} project={reaching} />
      ) : (
        lead && <ClientExample project={lead} title={asHeading(workTitle)} body={workBody} />
      )}

      {profile && (
        <Band ground="pale" className="tu-town-local">
          <Question>Do you know {area.name}?</Question>
          <div>
            <Answer as="h3">{asHeading(profile.local.title)}</Answer>
            <div className="tu-town-words">
              {profile.local.body.map(paragraph => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {nearby.length > 0 && <Coverage places={nearby} />}
              <p>
                {area.name} is in {joinNames(counties)}{' '}
                {counties.length > 1 ? 'counties' : 'County'}.
              </p>
            </div>
          </div>
        </Band>
      )}

      {opening && (
        <ClientRows
          title="Sites I built nearby"
          visit
          projects={[...new Set([reaching, lead].filter(Boolean))]}
        />
      )}

      {alsoLocal.length > 0 && (
        <ClientRows
          title={`More work in ${alsoLocal.every(isHere) ? '' : 'and around '}${area.name}`}
          projects={alsoLocal}
        />
      )}

      <Band ground="navy" className="tu-town-trades">
        <h2>Common work around {area.name}</h2>
        <RuledList
          size="large"
          items={trades.map(trade => ({
            title: trade.name,
            detail: trade.needs[0],
            to: `/industries/${trade.id}`,
          }))}
        />
      </Band>

      <Band className="tu-town-services">
        <div>
          <Answer as="h2">What I build in {area.name}</Answer>
          {profile && <p>{profile.close}</p>}
        </div>
        <ul>
          {SERVICE_LINES.map(service => (
            <li key={service.slug}>
              <Link to={service.path}>{service.name}</Link>
            </li>
          ))}
          <li>
            <Link to="/services">All Services</Link>
          </li>
        </ul>
      </Band>

      <Closing text={`Hi Trenton. My business is in ${area.name} and I need a website.`} />
    </>
  )
}
