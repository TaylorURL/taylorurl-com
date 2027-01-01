import { Link } from 'react-router-dom'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import SEO from '@components/seo/SEO'
import { SERVICE_LINES } from '@constants/pages/ServiceConstants'
import { SERVICE_PAGES } from '@constants/pages/ServiceDetailConstants'
import { servicePage } from '@utils/services/ServicePageUtility'
import { AREA_SERVED, BUSINESS_ID, SERVICE_AREAS, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import ServiceActions from './parts/ServiceActions'
import ServiceStill from './parts/ServiceStill'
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
  title: 'I build it, host it, and answer when you call.',
  lead: 'A website for shops, restaurants, trades, and pros around Baytown and the Houston area.',
  lines: {
    'new-website':
      'Designed from scratch around your business and the customers you want walking in.',
    redesign:
      'A dated site that isn’t bringing in business, rebuilt from the ground up so you look as good online as you do in person.',
  },
  tags: {
    redesign: 'An example, before and after.',
    'new-website': 'Shown: Southeast Arbor Care, a client.',
  },
  // The drawn example leads: a client picture in the first screen would hold up the heading on a phone.
  opening: ['redesign', 'new-website'],
  // Grouped by what the owner is after. The menu's own order is in ServiceConstants.
  groups: [
    {
      title: 'I want it to bring in work.',
      lead: 'All four come with every site I build. The pictures here are examples.',
      ground: 'blue',
      look: 'wall',
      slugs: ['online-tools', 'seo', 'business-email', 'ad-tracking'],
    },
    {
      title: 'I don’t want to think about it.',
      lead: 'That’s what the monthly is for. The days here are an example month.',
      ground: 'navy',
      look: 'wall',
      slugs: ['care'],
    },
    {
      title: 'I want fewer jobs done by hand.',
      lead: 'Each of these is a project of its own, and I quote it on its own, with a plan and a price in writing before any work starts. The pictures here are examples.',
      look: 'rows',
      slugs: ['automation', 'ai-integration', 'desktop-apps', 'mobile-apps'],
    },
  ],
  holds: {
    title: 'Six things you never have to ask for',
    items: [
      'Works on every phone',
      'Built for Google to read',
      'Backed up and kept secure',
      'Domain set up for you',
      'Changes any time, no fee',
      'Quick page loads',
    ],
  },
  closing: 'Hi Trenton. Here’s what I need:',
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
  groups: [],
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

/** What an owner would text, with the answer as a picture of the thing. The id is the slug so `/services#<slug>` lands on it. */
function Asks({ slugs, look }) {
  return (
    <ul className={`tu-sv-asks is-${look}`}>
      {slugs.map(servicePage).map(page => (
        <li key={page.slug} id={page.slug} className={`is-${page.slug}`}>
          <Link to={page.path}>
            {page.said && <span className="tu-msg is-you is-large">{page.said}</span>}
            <ServiceStill slug={page.slug} />
            <span className="tu-sv-asks-line">
              <b>{page.name}</b>
              {DOC.lines[page.slug] ?? page.summary}
              {DOC.tags?.[page.slug] && <small className="tu-sv-tag">{DOC.tags[page.slug]}</small>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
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

      {IS_SECOND_SITE ? (
        <Opening title={DOC.title} lead={DOC.lead} actions={<ServiceActions />}>
          <Asks slugs={SERVICE_LINES.map(line => line.slug)} look="rows" />
        </Opening>
      ) : (
        <Opening
          ground="pale"
          title={DOC.title}
          lead={DOC.lead}
          actions={<ServiceActions />}
          className="tu-sv-index"
        >
          <Asks slugs={DOC.opening} look="pair" />
        </Opening>
      )}

      {DOC.groups.map(({ title, lead, ground, look, slugs }) => (
        <Band key={title} ground={ground} className="tu-sv-group">
          <Answer as="h2" size="large">
            {title}
          </Answer>
          <p>{lead}</p>
          <Asks slugs={slugs} look={look} />
        </Band>
      ))}

      <Band ground="pale" className="tu-sv-holds">
        <Answer as="h2" size="large">
          {DOC.holds.title}
        </Answer>
        <ul>
          {DOC.holds.items.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {/* Compares the site key, not the list length: only the key folds at build time,
            so the town copy stays out of the second site's bundle. */}
        {IS_SECOND_SITE ? null : (
          <dl>
            <div>
              <dt>Where I work, across the Houston area</dt>
              <dd>{SERVICE_AREAS.join(', ')}</dd>
            </div>
          </dl>
        )}
      </Band>

      <Closing text={DOC.closing} />
    </div>
  )
}
