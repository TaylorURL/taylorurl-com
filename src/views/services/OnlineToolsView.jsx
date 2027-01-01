import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { ToolPaypal } from '@components/marks/ToolPaypal'
import { ToolQuickBooks } from '@components/marks/ToolQuickBooks'
import { ToolSquare } from '@components/marks/ToolSquare'
import { ToolStripe } from '@components/marks/ToolStripe'
import { serves } from '@utils/navigation/NavigationUtility'
import { AREA_SERVED, BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { relatedServices, servicePage } from '@utils/services/ServicePageUtility'
import BookingExample from './parts/examples/BookingExample'
import ServiceActions from './parts/ServiceActions'
import { ItemAnswer } from './parts/ItemAnswer'
import StudioServiceLanding from './parts/StudioServiceLanding'

// Has its own view because it must name the payment and booking accounts.
// ServiceDetailConstants still holds its name, summary and path, so cards, menus and the sitemap need not know.
const SLUG = 'online-tools'
const PAGE = servicePage(SLUG)

const FACTS = [
  { label: 'Price', value: 'Part of the price of the site' },
  { label: 'Checkout', value: 'Stripe, Square, or PayPal' },
  { label: 'Card fees', value: 'Billed by the processor, not through me' },
]

const COVERS = [
  {
    title: 'Booking from a phone',
    body: 'Customers can book a slot at ten at night, from the hours and services you actually offer, and get a reminder the morning of the appointment.',
  },
  {
    title: 'Ordering ahead',
    body: 'Your menu or catalog is on the site. Customers order and pay there, and the kitchen or the counter gets a note when an order comes in.',
  },
  {
    title: 'Payment that lands',
    body: 'Customers check out through Stripe, Square, or PayPal, and the money goes into your account. It never passes through mine.',
  },
  {
    title: 'Quote and intake forms',
    body: 'The form asks once for everything you need to price a job, and sends it to your inbox.',
  },
  {
    title: 'Customer accounts',
    body: 'Logins for customers who want to see their bookings, invoices, or history without calling to ask.',
  },
  {
    title: 'Your side of it',
    body: 'Your back-office screens show today’s work, on your phone or the machine at the counter.',
  },
]

const PLATFORMS = [
  { name: 'Stripe', mark: ToolStripe },
  { name: 'Square', mark: ToolSquare },
  { name: 'PayPal', mark: ToolPaypal },
  { name: 'Jobber' },
  { name: 'Housecall Pro' },
  { name: 'ServiceTitan' },
  { name: 'QuickBooks', mark: ToolQuickBooks },
  { name: 'Toast' },
  { name: 'Anything else with an API' },
]

const PLATFORM_NOTE =
  'Product names and marks belong to their owners. Naming one here is not a partnership, an endorsement, or an official integration, and what each of them charges is billed by them.'

function Platforms() {
  return (
    <>
      <p className="tu-sd-platforms-lead">
        I open each one in your business’s name and set it up inside your own account, so the site
        never depends on an account somebody else owns.
      </p>
      <ul className="tu-sd-platforms">
        {PLATFORMS.map(({ name, mark: Mark }) => (
          <li key={name}>
            {Mark && <Mark aria-hidden="true" />}
            {name}
          </li>
        ))}
      </ul>
      <p className="tu-sd-note">{PLATFORM_NOTE}</p>
    </>
  )
}

const SECTIONS = [
  {
    id: 'platforms',
    title: 'The accounts the money and the bookings run through',
    content: <Platforms />,
  },
]

const EXAMPLE = {
  host: 'baytowngokarts.com',
  line: 'Kart heats, bounce houses, and a party room in Baytown. Customers put ticket bundles and party packages in a cart and pay through Stripe Checkout, then call to lock in the party date.',
}

const FIT = [
  {
    title: 'A booking link is enough when',
    body: 'One person takes one kind of appointment, and a link to a calendar somebody else hosts does not cost you customers.',
  },
  {
    title: 'Built-in booking makes sense when',
    body: 'Customers leave when they are sent off the site, the services and the staff need their own rules, or the booking has to reach the software the business already runs.',
  },
]

// Checked against the route table so a hand-typed link must be a real page.
const PROCESS = serves('/process') ? { to: '/process', label: 'How a Build Runs' } : null

const QUESTIONS = [
  {
    q: 'Do I need booking built in, or will a link do?',
    a: (
      <ItemAnswer
        lede="Plenty of businesses are fine with a booking link. We’ll settle which you need on the first call, before I quote anything."
        items={FIT}
      />
    ),
  },
  {
    q: 'How long does it take?',
    a: (
      <>
        <p>
          The site takes two to four weeks. Building in booking and ordering adds to that, and we
          agree on the date with the plan before any work starts.
        </p>
        {PROCESS && (
          <p>
            <ActionLink to={PROCESS.to} kind="text">
              {PROCESS.label}
            </ActionLink>
          </p>
        )}
      </>
    ),
  },
  {
    q: 'What does it cost to run?',
    a: 'Booking, ordering, and payment are part of the price of the site. That price depends on how big the whole project is, so you get the number in writing and agree to it before anything starts. Your payment processor bills you directly for what it charges per transaction.',
  },
]

const RELATED = ['new-website', 'ad-tracking', 'mobile-apps']

export default function OnlineToolsView() {
  return (
    <div>
      <SEO
        title="Online Booking and Ordering in Baytown, TX"
        description="Online booking, ordering ahead, and payment built into a small business website, with checkout through Stripe, Square, or PayPal, wired to the software you run."
        path={PAGE.path}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
            { name: PAGE.name, path: PAGE.path },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            '@id': `${SITE_URL}${PAGE.path}#service`,
            serviceType: PAGE.name,
            name: PAGE.name,
            description:
              'Booking, ordering, payment, and customer accounts built onto a small business website and wired to the software the business already runs.',
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
          },
        ]}
      />
      <BookingExample
        title="Take the booking while you are on a job."
        lead="Customers book a slot from their phone at night or order ahead, and the money lands in your account. I build it into your site and connect it to the software you already run."
        actions={<ServiceActions />}
      />
      <StudioServiceLanding
        covers={COVERS}
        sections={SECTIONS}
        example={EXAMPLE}
        cost={QUESTIONS[2]}
        facts={FACTS}
        questions={QUESTIONS.slice(0, 2)}
        related={relatedServices(SLUG, RELATED)}
        closing="Hi Trenton. I want people to book on my site."
      />
    </div>
  )
}
