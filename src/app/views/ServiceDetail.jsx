import { useParams } from 'react-router-dom'
import PageHero from '@components/PageHero'
import CtaBanner from '@components/CtaBanner'
import Seo from '@components/Seo'
import NotFound from '@views/NotFound'
import { AREA_SERVED, BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo'
import { PRICE_OFFERS } from '@data/pricing'
import { EXTRA_SERVICES, otherServices, servicePage } from '@data/serviceDetail'
import ServiceSection from './services/ServiceSection'
import FactMesh from './services/FactMesh'
import ServiceCards from './services/ServiceCards'
import SectionLink from './services/SectionLink'

/**
 * One service line's own page. The four lines share a shape — what the work
 * covers, what it does not, how long it takes, what it costs to run — so they
 * share a view and differ only in the content `@data/serviceDetail` holds
 * against their slug.
 *
 * A slug no line carries reaches the 404 page. Only the four are prerendered,
 * so this is the answer to a hand-typed address rather than to a link.
 */
export default function ServiceDetail() {
  const { service } = useParams()
  const page = servicePage(service)

  if (!page) return <NotFound />

  const terms = [
    { title: 'How Long It Takes', body: page.timeline },
    { title: 'What It Costs to Run', body: page.running },
  ]

  return (
    <div>
      <Seo
        title={`${page.name} — Baytown, TX`}
        description={page.description}
        path={page.path}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
            { name: page.name, path: page.path },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            '@id': `${SITE_URL}${page.path}#service`,
            serviceType: page.name,
            name: page.name,
            description: page.lede,
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
            offers: PRICE_OFFERS,
          },
        ]}
      />
      <PageHero eyebrow={page.eyebrow} title={page.name} description={page.lede} />

      <ServiceSection
        id="covers"
        ground="paper"
        eyebrow="What It Covers"
        title="What you get."
        lede="Everything below is part of the work. Nothing here is an upgrade."
      >
        <FactMesh items={page.covers} ground="paper" columns={{ base: 1, sm: 2, lg: 3 }} />
      </ServiceSection>

      <ServiceSection
        id="limits"
        ground="band"
        eyebrow="What It Does Not"
        title="What it does not cover."
        lede="You find this out now, not halfway through the work."
      >
        <FactMesh items={page.excludes} ground="band" columns={{ base: 1, sm: 2 }} />
      </ServiceSection>

      <ServiceSection
        id="terms"
        ground="paper"
        eyebrow="Time and Cost"
        title="How long it takes, and what it runs."
      >
        <FactMesh items={terms} ground="paper" columns={{ base: 1, sm: 2 }} />
        <div className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
          <SectionLink to="/pricing" label="The Whole Price" ground="paper" />
          <SectionLink to="/process" label="How a Build Runs" ground="paper" />
          {page.beside && (
            <SectionLink to={page.beside.to} label={page.beside.label} ground="paper" />
          )}
        </div>
      </ServiceSection>

      <ServiceSection
        id="more"
        ground="paper"
        eyebrow="The Rest of It"
        title="Everything else on offer."
      >
        <ServiceCards
          pages={[...otherServices(page.slug), ...EXTRA_SERVICES]}
          ground="paper"
          columns={{ base: 1, sm: 2, lg: 3 }}
        />
      </ServiceSection>

      <CtaBanner
        eyebrow="Let’s Talk"
        heading="Tell me what"
        accentText="you need."
        description="Pick your trade and the page fills in around it, price included. Or send a message. I read it and answer it myself, usually within the hour."
        primaryLabel="Start a Project"
        primaryTo="/start"
        secondaryLabel="See the Price"
        secondaryTo="/pricing"
      />
    </div>
  )
}
