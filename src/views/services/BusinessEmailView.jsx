import SEO from '@components/seo/SEO'
import { AREA_SERVED, BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { relatedServices, servicePage } from '@utils/services/ServicePageUtility'
import AddressExample from './parts/examples/AddressExample'
import ServiceActions from './parts/ServiceActions'
import ServiceLanding from './parts/ServiceLanding'

// Optional chaining: the second site's prerender loads this module, where the service record is null.
const SLUG = 'business-email'
const PAGE = servicePage(SLUG)
const PAGE_PATH = PAGE?.path
const PAGE_NAME = PAGE?.name

const FACTS = [
  { label: 'Setup and the move', value: 'Part of the build' },
  { label: 'Mailboxes', value: 'Billed to you by the provider' },
  { label: 'The switch', value: 'On a date you pick' },
]

const COVERS = [
  {
    title: 'Your own address',
    body: 'Mail at yourbusiness.com, on the same domain as the website, so the two read as one business.',
  },
  {
    title: 'Mailboxes for your team',
    body: 'One for the shop and one for each person, created and handed over working.',
  },
  {
    title: 'Forwarding and aliases',
    body: 'Sales, service, and billing addresses all landing wherever they should land.',
  },
  {
    title: 'Records set right',
    body: 'SPF, DKIM, and DMARC in place, which is what keeps your mail out of a customer’s junk folder.',
  },
  {
    title: 'Signed in everywhere',
    body: 'Phones, tablets, and desktop mail programs, each one sending and receiving before it is handed back.',
  },
  {
    title: 'Moved across',
    body: 'Old mail, contacts, and calendars carried over from whatever runs it today.',
  },
]

const PROVIDERS = [
  {
    title: 'Google Workspace',
    logo: 'google',
    body: 'Set up, licensed, and migrated directly, with Gmail, Drive, and Calendar on your own domain.',
  },
  {
    title: 'Microsoft 365',
    logo: 'microsoft',
    body: 'Set up, licensed, and migrated directly, with Outlook, OneDrive, and Teams on your own domain.',
  },
  {
    title: 'Any other provider',
    body: 'GoDaddy, Yahoo, an old host’s mail server, or whatever the last person set up. It moves the same way.',
  },
  {
    title: 'Nothing set up yet',
    body: 'A clean set of mailboxes on the domain, with the free account left running until you are ready.',
  },
]

const SECTIONS = [{ id: 'providers', title: 'Where your email lives now', items: PROVIDERS }]

const QUESTIONS = [
  {
    q: 'How long does it take?',
    a: 'Set up before the site goes live, with the move run on a date you pick so nothing lands in a mailbox nobody is watching.',
  },
  {
    q: 'What does it cost to run?',
    a: 'Setup and the move are part of the build. After that the only cost beyond the monthly is what the provider charges per mailbox, and the provider bills you for it.',
  },
]

const RELATED = ['new-website', 'care', 'online-tools']

export default function BusinessEmailView() {
  return (
    <div>
      <SEO
        title="Company Email Setup in Baytown, TX"
        description="Company email on your own domain: mailboxes, forwarding, aliases, and migration to Google Workspace or Microsoft 365, set up for Houston-area businesses."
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
            serviceType: 'Company email setup and migration',
            name: 'Company email on your own domain',
            description:
              'Mailboxes, forwarding, aliases, and migration onto Google Workspace, Microsoft 365, or another provider, on the business’s own domain.',
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
          },
        ]}
      />
      <AddressExample
        title="Mail that reads as the business."
        lead="An address at your own domain instead of yourbusiness@gmail.com, with mailboxes, forwarding, aliases, and the move off whatever runs it today."
        actions={<ServiceActions />}
      />
      <ServiceLanding
        covers={COVERS}
        look="rows"
        sections={SECTIONS}
        cost={QUESTIONS[1]}
        facts={FACTS}
        questions={QUESTIONS.slice(0, 1)}
        related={relatedServices(SLUG, RELATED)}
        closing="Hi Trenton. I want email at my own business name."
      />
    </div>
  )
}
