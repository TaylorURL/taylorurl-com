import { Link } from 'react-router-dom'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import SEO from '@components/seo/SEO'
import { SERVICE_LINES } from '@constants/pages/ServiceConstants'
import { SERVICE_PAGES } from '@constants/pages/ServiceDetailConstants'
import { servicePage } from '@utils/services/ServicePageUtility'
import { AREA_SERVED, BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import ServiceActions from './parts/ServiceActions'
import ServiceStill from './parts/ServiceStill'
import StudioServices from './parts/StudioServices'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import './parts/ServiceStyles.css'

// `IS_SECOND_SITE` is a build-time literal, so the other site's record is dropped from the bundle.
const STUDIO = {
  seoTitle: 'Small Business Websites in Baytown, TX',
  seoDescription:
    'Small business websites in Baytown, TX: custom sites and redesigns with booking, company email, ad tracking, SEO, and hosting included, plus apps and automation.',
  serviceType: 'Web Development',
  serviceName: 'Small business websites, apps, and software',
  catalogName: 'Small business website and software services',
}

const SECOND_SITE = {
  seoTitle: 'Software, Tracking Repair, and Outbound',
  seoDescription:
    'Custom software built to order, conversion tracking repaired so it reports the leads that came in, and outbound email run from a sending domain of your own.',
  serviceType: 'Software Development',
  serviceName: 'Software engineering, tracking repair, and outbound email',
  catalogName: 'Engineering, tracking, and outbound services',
  title: 'Software built to order, tracking repaired, outbound run.',
  lead: 'Three services, for companies anywhere. The pictures here are examples.',
  lines: {
    'software-engineering':
      'A job that runs on spreadsheets and email, or two systems that never pass anything between them, built into software that is yours to keep.',
    'tracking-repair':
      'Conversions moved off page loads and onto a booked job or a form that reached your inbox, so the ad platform counts the work that came in.',
    outbound:
      'The list, the writing, the sending, and the replies, all run from a domain registered for you and warmed up before it sends at full rate.',
  },
  holds: {
    title: 'Six things that are true of all three',
    items: [
      'A scope and a price in writing',
      'A finish date before work starts',
      'What is not included, named first',
      'A direct line, no ticket queue',
      'A reply usually within the hour',
      'No term to sign',
    ],
  },
  closing: 'Hi Trenton. Here’s which one I need:',
}

const DOC = IS_SECOND_SITE ? SECOND_SITE : STUDIO

/** Each service with a picture of it. The id is the slug so `/services#<slug>` lands on it. */
function Asks() {
  return (
    <ul className="tu-sv-asks is-rows">
      {SERVICE_LINES.map(({ slug }) => servicePage(slug)).map(page => (
        <li key={page.slug} id={page.slug} className={`is-${page.slug}`}>
          <Link to={page.path}>
            <ServiceStill slug={page.slug} />
            <span className="tu-sv-asks-line">
              <b>{page.name}</b>
              {SECOND_SITE.lines[page.slug] ?? page.summary}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function SecondSiteServices() {
  const { title, lead, holds, closing } = SECOND_SITE
  return (
    <>
      <Opening title={title} lead={lead} actions={<ServiceActions />}>
        <Asks />
      </Opening>
      <Band ground="pale" className="tu-sv-holds">
        <Answer as="h2" size="large">
          {holds.title}
        </Answer>
        <ul>
          {holds.items.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Band>
      <Closing text={closing} />
    </>
  )
}

export default function ServicesView() {
  return (
    <div>
      <SEO
        title={DOC.seoTitle}
        description={DOC.seoDescription}
        path="/services"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            serviceType: DOC.serviceType,
            name: DOC.serviceName,
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: DOC.catalogName,
              itemListElement: SERVICE_PAGES.map(line => ({
                '@type': 'Offer',
                itemOffered: {
                  '@type': 'Service',
                  '@id': `${SITE_URL}${line.path}#service`,
                  name: line.name,
                  description: line.summary,
                  url: `${SITE_URL}${line.path}`,
                },
              })),
            },
          },
        ]}
      />

      {IS_SECOND_SITE ? <SecondSiteServices /> : <StudioServices />}
    </div>
  )
}
