import { useParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { TextLink } from '@components/kit/TextLink'
import NotFoundView from '@views/errors/NotFoundView'
import { AREA_SERVED, BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo/SEOConstants'
import { serves } from '@constants/navigation/NavigationConstants'
import { relatedServices, servicePage } from '@constants/pages/ServiceDetailConstants'
import ServiceLanding, { ItemAnswer } from './parts/ServiceLanding'
import { IS_SECOND_SITE, SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

const STUDIO = {
  ask: { timeline: 'How long does it take?', running: 'What does it cost to run?' },
  process: { to: '/process', label: 'How a Build Runs' },
  cta: 'Tell me what you need.',
}

const SECOND_SITE = {
  ask: { timeline: 'How long does it take?', running: 'What does it cost?' },
  process: null,
  cta: 'Start with a call.',
}

const DOC = IS_SECOND_SITE ? SECOND_SITE : STUDIO

// Checked against the route table so a hand-typed link must be a real page.
const PROCESS = DOC.process && serves(DOC.process.to) ? DOC.process : null

function questionsFor(page) {
  const ask = { ...DOC.ask, ...page.ask }
  const timeline = PROCESS ? (
    <>
      <p>{page.timeline}</p>
      <p>
        <TextLink to={PROCESS.to} label={PROCESS.label} />
      </p>
    </>
  ) : (
    page.timeline
  )
  return [
    { q: ask.timeline, a: timeline },
    { q: ask.running, a: page.running },
    ...(page.sections ?? [])
      .filter(section => section.as === 'question')
      .map(section => ({
        q: section.question,
        a: <ItemAnswer lede={section.lede} items={section.items} />,
      })),
  ]
}

// Bespoke slugs have their own routes first, so they reach here only on a site that never built them, and get the 404.
export default function ServiceDetailView() {
  const { service } = useParams()
  const page = servicePage(service)

  if (!page?.covers) return <NotFoundView />

  return (
    <div>
      <SEO
        title={SITE.location ? `${page.name} in ${SITE.locationShort}` : page.name}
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
            offers: page.offers,
          },
        ]}
      />
      <ServiceLanding
        title={page.title ?? page.name}
        lead={page.lede}
        facts={page.facts}
        covers={page.covers}
        coversTitle={page.coversHeading?.title}
        sections={(page.sections ?? []).filter(section => section.as !== 'question')}
        example={page.example}
        questions={questionsFor(page)}
        related={relatedServices(page.slug, page.related)}
        cta={page.cta ?? DOC.cta}
      />
    </div>
  )
}
