import SEO from '@components/seo/SEO'
import { AREA_SERVED, BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { relatedServices, servicePage } from '@utils/services/ServicePageUtility'
import AddressExample from './parts/examples/AddressExample'
import ServiceActions from './parts/ServiceActions'
import StudioServiceLanding from './parts/StudioServiceLanding'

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
    body: 'Email at yourbusiness.com, on the same domain as your website, so both look like one business.',
  },
  {
    title: 'Mailboxes for your team',
    body: 'I set up one for the shop and one for each person, and hand them over working.',
  },
  {
    title: 'Forwarding and aliases',
    body: 'Sales, service, and billing addresses each go to whoever should get them.',
  },
  {
    title: 'Records set right',
    body: 'I put SPF, DKIM, and DMARC in place. They keep your mail out of a customer’s junk folder.',
  },
  {
    title: 'Signed in everywhere',
    body: 'I set up your phones, tablets, and desktop mail programs, and check that each one sends and receives before I hand it back.',
  },
  {
    title: 'Moved across',
    body: 'I carry over your old mail, contacts, and calendars from whatever you use now.',
  },
]

const PROVIDERS = [
  {
    title: 'Google Workspace',
    logo: 'google',
    body: 'I set it up, license it, and move your mail over directly, with Gmail, Drive, and Calendar on your own domain.',
  },
  {
    title: 'Microsoft 365',
    logo: 'microsoft',
    body: 'I set it up, license it, and move your mail over directly, with Outlook, OneDrive, and Teams on your own domain.',
  },
  {
    title: 'Any other provider',
    body: 'GoDaddy, Yahoo, an old host’s mail server, or whatever the last person set up. I move it the same way.',
  },
  {
    title: 'Nothing set up yet',
    body: 'I set up a clean set of mailboxes on your domain and leave the free account running until you’re ready.',
  },
]

const SECTIONS = [{ id: 'providers', title: 'Where your email lives now', items: PROVIDERS }]

const QUESTIONS = [
  {
    q: 'How long does it take?',
    a: 'I set it up before the site goes live and run the move on a date you pick, so nothing lands in a mailbox nobody is watching.',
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
        title="Email that comes from your business."
        lead="Get an address at your own domain instead of yourbusiness@gmail.com. I set up the mailboxes, forwarding, and aliases, and move you off whatever you use today."
        actions={<ServiceActions />}
      />
      <StudioServiceLanding
        covers={COVERS}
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
