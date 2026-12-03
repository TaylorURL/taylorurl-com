import { Fragment } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CallToAction } from '@components/kit/CallToAction'
import { FactList } from '@components/kit/FactList'
import { Grid } from '@components/kit/Grid'
import { LinkCard } from '@components/kit/LinkCard'
import { PageIntro } from '@components/kit/PageIntro'
import { Prose } from '@components/kit/Prose'
import { Section } from '@components/kit/Section'
import { SectionHead } from '@components/kit/SectionHead'
import { TYPE } from '@constants/kit/KitStyleConstants'
import SEO from '@components/seo/SEO'
import NotFoundView from '@views/errors/NotFoundView'
import ClientExample from '@components/portfolio/ClientExample'
import { LAUNCH_FACTS, asHeading, joinNames } from '@utils/portfolio/WorkUtility'
import {
  areaBySlug,
  townSlug,
  workInTown,
  workNear,
} from '@constants/towns-and-trades/AreaConstants'
import { TRADES } from '@constants/towns-and-trades/TradeConstants'
import { BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo/SEOConstants'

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
  // Leaves out work that only reaches the town, so the line names businesses that trade here.
  const filedHere = local.filter(
    project => project.town === area.name || project.slug === profile?.client
  )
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

  const facts = [
    counties.length > 0 && {
      label: counties.length > 1 ? 'Counties' : 'County',
      value: joinNames(counties),
    },
    filedHere.length > 0
      ? { label: 'Live here', value: joinNames(filedHere.map(project => project.name)) }
      : lead && { label: 'Example site', value: [lead.name, leadTown].filter(Boolean).join(', ') },
    LAUNCH_FACTS[0],
  ].filter(Boolean)

  const workTitle =
    profile?.work?.title ||
    (local.length ? `Work already live in ${area.name}` : `Work already live near ${area.name}`)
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

      <PageIntro
        title={`Websites for ${area.name} businesses.`}
        lead={
          profile?.lede ||
          `Custom sites for the shops, trades, restaurants, and independent pros working in ${area.name}, built and looked after from Baytown.`
        }
        media={<FactList items={facts} />}
      />

      {lead && (
        <ClientExample
          label="Live work"
          project={lead}
          title={asHeading(workTitle)}
          body={workBody}
          more={alsoLocal}
          moreTitle={`More work in ${area.name}`}
        />
      )}

      {profile && (
        <Section label={`The work in ${area.name}`}>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-14">
            <h2 className={TYPE.h2}>{asHeading(profile.local.title)}</h2>
            <Prose className="min-w-0 [&>p:first-child]:mt-0">
              {profile.local.body.map(paragraph => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {nearby.length > 0 && <Coverage places={nearby} />}
            </Prose>
          </div>
        </Section>
      )}

      <Section label="Trades">
        <SectionHead title={`Common work around ${area.name}`} />
        <Grid cols={3}>
          {trades.map(trade => (
            <LinkCard
              key={trade.id}
              to={`/industries/${trade.id}`}
              title={trade.name}
              body={trade.needs[0]}
            />
          ))}
        </Grid>
      </Section>

      <CallToAction title={`Start a site for ${area.name}.`} />
    </>
  )
}
