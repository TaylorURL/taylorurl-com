import { useParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import NotFoundView from '@views/errors/NotFoundView'
import { AREA_SERVED, BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { serves } from '@utils/navigation/NavigationUtility'
import { relatedServices, servicePage } from '@utils/services/ServicePageUtility'
import AdExample from './parts/examples/AdExample'
import CounterExample from './parts/examples/CounterExample'
import EntryExample from './parts/examples/EntryExample'
import InboxExample from './parts/examples/InboxExample'
import MonthExample from './parts/examples/MonthExample'
import RebuildExample from './parts/examples/RebuildExample'
import StairExample from './parts/examples/StairExample'
import SystemsExample from './parts/examples/SystemsExample'
import TradesExample from './parts/examples/TradesExample'
import TrailExample from './parts/examples/TrailExample'
import ServiceActions from './parts/ServiceActions'
import { ItemAnswer } from './parts/ItemAnswer'
import ServiceLanding from './parts/ServiceLanding'
import StudioServiceLanding from './parts/StudioServiceLanding'
import { IS_SECOND_SITE, SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

const STUDIO = {
  ask: { timeline: 'How long does it take?', running: 'What does it cost to run?' },
  process: { to: '/process', label: 'How a Build Runs' },
  // The first screen of each page is the service itself, working.
  first: {
    'new-website': TradesExample,
    redesign: RebuildExample,
    care: MonthExample,
    'ad-tracking': AdExample,
    'desktop-apps': CounterExample,
    automation: EntryExample,
    'ai-integration': InboxExample,
  },
}

const SECOND_SITE = {
  ask: { timeline: 'How long does it take?', running: 'What does it cost?' },
  process: null,
  first: {
    'software-engineering': SystemsExample,
    'tracking-repair': TrailExample,
    outbound: StairExample,
  },
}

const DOC = IS_SECOND_SITE ? SECOND_SITE : STUDIO
const Landing = IS_SECOND_SITE ? ServiceLanding : StudioServiceLanding

// Checked against the route table so a hand-typed link must be a real page.
const PROCESS = DOC.process && serves(DOC.process.to) ? DOC.process : null

function questionsFor(page, ask) {
  const timeline = PROCESS ? (
    <>
      <p>{page.timeline}</p>
      <p>
        <ActionLink to={PROCESS.to} kind="text">
          {PROCESS.label}
        </ActionLink>
      </p>
    </>
  ) : (
    page.timeline
  )
  return [
    { q: ask.timeline, a: timeline },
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

  const ask = { ...DOC.ask, ...page.ask }
  const Example = DOC.first[page.slug]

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
      <Example
        title={page.title}
        lead={page.lead ?? page.lede}
        actions={<ServiceActions />}
        uses={page.uses}
      />
      <Landing
        covers={page.covers}
        coversTitle={page.coversTitle}
        sections={(page.sections ?? []).filter(section => section.as !== 'question')}
        example={page.example}
        cost={{ q: ask.running, a: page.running }}
        facts={page.facts}
        questions={questionsFor(page, ask)}
        related={relatedServices(page.slug, page.related)}
        closing={page.closing ?? `Hi Trenton. I’m asking about ${page.name.toLowerCase()}.`}
      />
    </div>
  )
}
