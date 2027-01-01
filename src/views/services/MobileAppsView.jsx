import { BrandLogo } from '@components/marks/BrandLogo'
import SEO from '@components/seo/SEO'
import { AREA_SERVED, BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { relatedServices, servicePage } from '@utils/services/ServicePageUtility'
import AppExample from './parts/examples/AppExample'
import ServiceActions from './parts/ServiceActions'
import { ItemAnswer } from './parts/ItemAnswer'
import StudioServiceLanding from './parts/StudioServiceLanding'

// Optional chaining: the second site's prerender loads this module, where the service record is null.
const SLUG = 'mobile-apps'
const PAGE = servicePage(SLUG)
const PAGE_PATH = PAGE?.path
const PAGE_NAME = PAGE?.name

const FACTS = [
  {
    label: 'Published on',
    value: (
      <span className="tu-stores">
        <span className="tu-brand">
          <BrandLogo name="apple" />
          The App Store
        </span>
        <span className="tu-brand">
          <BrandLogo name="googleplay" />
          Google Play
        </span>
      </span>
    ),
  },
  { label: 'Price', value: 'One build fee, then a monthly' },
  { label: 'Store fees', value: 'Paid by you, straight to the stores' },
]

const COVERS = [
  {
    title: 'Both stores',
    body: 'I build it once for the App Store and Google Play, so iPhone and Android customers open the same app.',
  },
  {
    title: 'Laid out for a thumb',
    body: 'The screens are designed for one hand on a phone.',
  },
  {
    title: 'Connected to the site',
    body: 'The app and the website share the same bookings, orders, and customer records, so nothing is entered twice.',
  },
  {
    title: 'Sign-in and accounts',
    body: 'Customers sign in with Apple, Google, or a phone number. Staff get their own access, set per person.',
  },
  {
    title: 'Push notifications',
    body: 'Customers get a reminder the morning of an appointment, or a note when an order is ready, on the phone in their pocket.',
  },
  {
    title: 'Listed and approved',
    body: 'I open the developer accounts in your name, write the store listings, and handle the review until both stores say yes.',
  },
]

const USES = [
  {
    title: 'Booking and ordering',
    body: 'Customers book a chair, a table, or a visit, or order ahead, from an icon on their home screen.',
  },
  {
    title: 'Repeat business',
    body: 'Points, punch cards, and offers that live in the app.',
  },
  {
    title: 'A tool for the crew',
    body: 'Job sheets, photos, checklists, and time on site, filled in on the phone the technician already carries.',
  },
  {
    title: 'A customer portal',
    body: 'Invoices, appointment history, and documents in one place a customer can open without calling.',
  },
]

const FIT = [
  {
    title: 'The site is enough when',
    body: 'A customer visits once or twice a year. A website that works well on a phone does that job, and nobody installs an app for it.',
  },
  {
    title: 'An app makes sense when',
    body: 'The same people come back every week, staff work from the field, or a reminder on the lock screen is worth more than an email.',
  },
]

const QUESTIONS = [
  {
    q: 'Do I need an app, or is the site enough?',
    a: (
      <ItemAnswer
        lede="Most businesses don’t need an app. We’ll settle which you need on the first call, before I quote anything."
        items={FIT}
      />
    ),
  },
  {
    q: 'How long does it take?',
    a: 'Longer than a website, because I have to satisfy two stores and build a back end. You get the finish date in writing with the price. At the end, store review adds a few days nobody controls.',
  },
  {
    q: 'What does it cost?',
    a: 'You pay one fee to build it, before the work begins, then a monthly to host the back end, publish updates, and keep it on both stores. The App Store and Google Play charge their own yearly developer fees, which you pay them directly.',
  },
]

const RELATED = ['desktop-apps', 'online-tools', 'automation']

export default function MobileAppsView() {
  return (
    <div>
      <SEO
        title="iOS and Android App Development in Baytown, TX"
        description="iOS and Android apps for Baytown, TX businesses: booking, ordering, loyalty, and tools for staff, wired to the website and published on both stores."
        path={PAGE_PATH}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
            { name: PAGE_NAME, path: PAGE_PATH },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            '@id': `${SITE_URL}${PAGE_PATH}#service`,
            serviceType: 'Mobile application development',
            name: 'iOS and Android apps for local businesses',
            description:
              'Apps for iPhone and Android, built beside the website they share data with, and published on the App Store and Google Play in the business’s own name.',
            url: `${SITE_URL}${PAGE_PATH}`,
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
          },
        ]}
      />
      <AppExample
        title="An app for the customers who keep coming back."
        lead="For iPhone and Android: booking, ordering, loyalty, or the tool your crew carries on the job. I build it alongside your site, connect the two, and price it in writing before any work starts."
        actions={<ServiceActions />}
        uses={USES}
      />
      <StudioServiceLanding
        covers={COVERS}
        cost={QUESTIONS[2]}
        facts={FACTS}
        questions={QUESTIONS.slice(0, 2)}
        related={relatedServices(SLUG, RELATED)}
        closing="Hi Trenton. I want an app for my customers."
      />
    </div>
  )
}
