import PageHero from '@components/PageHero'
import CtaBanner from '@components/CtaBanner'
import PriceFigures from '@components/PriceFigures'
import Seo from '@components/Seo'
import { AREA_SERVED, BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo'
import { GROUNDS } from '@constants/grounds'
import {
  BUILD_PRICE,
  MONTHLY_COVERS,
  MONTHLY_PRICE,
  PRICE_OFFERS,
  PRICE_BASIS,
  QUOTED_SEPARATELY,
} from '@data/pricing'
import ServiceSection from './services/ServiceSection'
import FactMesh from './services/FactMesh'
import SectionLink from './services/SectionLink'

const PAPER = GROUNDS.paper

// What the two figures do not stretch to. Each one is work somebody has to pay
// for, so it is named here rather than raised after a plan is agreed.
const NOT_INCLUDED = [
  {
    title: 'Logo Design and Photography',
    body: 'Both come from you. If neither exists yet, I can point you at the people who do that work.',
  },
  {
    title: 'Paid Advertising',
    body: 'No Google Ads and no social ads are bought or run here. The search work in the monthly is organic.',
  },
  {
    title: 'Booking, Ordering, and Accounts',
    body: 'A tool built onto the site is its own piece of work, quoted before it starts.',
  },
  {
    title: 'Mailbox Fees',
    body: 'Business email is set up and moved across here. Google or Microsoft bills you for each mailbox at their own rate.',
  },
]

// How money actually changes hands, in the order it happens.
const HOW_PAYING_WORKS = [
  {
    title: 'A Plan First',
    body: 'What is being built, what it includes, and what it costs, all in writing before any work starts.',
  },
  {
    title: 'Paid Up Front',
    body: `The ${BUILD_PRICE} is paid once, before the work begins. That is what books the time.`,
  },
  {
    title: 'Stripe Takes the Card',
    body: 'Checkout runs on Stripe. No card number is typed into this site, and none is kept here.',
  },
  {
    title: 'Month to Month',
    body: `The ${MONTHLY_PRICE} starts the day the build is paid for and goes on the same card each month. It stops when you say so.`,
  },
]

// The questions someone comparing two quotes actually has. Answered here in
// full, and published as FAQ markup so a search result can carry the answer.
const QUESTIONS = [
  {
    q: `What is in the ${BUILD_PRICE}?`,
    a: 'Design, the writing, the build itself, the domain set up, and launch day. One finished site, with no page or feature billed separately.',
  },
  {
    q: `What is in the ${MONTHLY_PRICE} a month?`,
    a: 'Hosting, daily backups, security, changes whenever you want them, realtime error monitoring, and the organic search work. There is no per-change fee.',
  },
  {
    q: 'Are there setup fees or extras?',
    a: 'No. The two figures are the standard price. Work past them, like a booking system or an ordering flow, is quoted case by case and agreed before it starts.',
  },
  {
    q: `Is the ${MONTHLY_PRICE} a month optional?`,
    a: 'No. It is what keeps the site online and looked after, so it runs for as long as the site does. There is no annual term to sign, and the figure does not change once it is set. If it does end, the site comes offline; your domain and your content go with you.',
  },
  {
    q: 'Who owns the domain?',
    a: 'You do. It is registered in your name, or it stays in the account you already have. If it needs to move, it moves with you.',
  },
  {
    q: 'What happens to the site if I stop the monthly?',
    a: 'It comes down. Hosting, backups, monitoring, and the search work all sit in the monthly, so nothing is paying to keep it up.',
  },
]

/**
 * The price on a page of its own, because it is what people search for and the
 * only other place it is stated is the last step of the configurator.
 *
 * The figures and what the monthly covers come from `@data/pricing`, so the two
 * pages cannot disagree about the number.
 */
export default function Pricing() {
  return (
    <div>
      <Seo
        title="Website Pricing — Baytown, TX"
        description={`What a website costs: from ${BUILD_PRICE} to build, then ${MONTHLY_PRICE} a month to host it, back it up, change it, monitor it, and work on its search.`}
        path="/pricing"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Pricing', path: '/pricing' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            '@id': `${SITE_URL}/pricing#offer`,
            serviceType: 'Web design, hosting, and maintenance',
            name: 'Small business website, built and looked after',
            description:
              'A custom website built for a local business, then hosted, maintained, monitored, changed on request, and worked on for organic search.',
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
            offers: PRICE_OFFERS,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: QUESTIONS.map(item => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
          },
        ]}
      />
      <PageHero
        eyebrow="Price"
        title="One price to build it. One to run it."
        description={`From ${BUILD_PRICE} up front and ${MONTHLY_PRICE} a month. That is where a small business site starts, and what most of them cost.`}
      />

      <ServiceSection
        id="figures"
        ground="paper"
        eyebrow="The Figures"
        title="Two numbers, and that is the price."
        lede="The build is paid once. The monthly covers everything the site needs after that, for as long as it runs."
      >
        <PriceFigures ground="paper" />
        <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-paper-soft">{PRICE_BASIS}</p>
      </ServiceSection>

      <ServiceSection
        id="monthly"
        ground="band"
        eyebrow="The Monthly"
        title={`What the ${MONTHLY_PRICE} covers.`}
        meta={<span className="section-label-sm text-ink-faint">{MONTHLY_PRICE} a month</span>}
      >
        <FactMesh items={MONTHLY_COVERS} ground="band" columns={{ base: 1, sm: 2, lg: 4 }} />
        <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
          {QUOTED_SEPARATELY}
        </p>
      </ServiceSection>

      <ServiceSection
        id="not-included"
        ground="paper"
        eyebrow="Not Included"
        title="What the price does not cover."
        lede="Every one of these is real work somebody pays for. Here they are, before you ask."
      >
        <FactMesh items={NOT_INCLUDED} ground="paper" columns={{ base: 1, sm: 2 }} />
        <div className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
          <SectionLink to="/services/online-tools" label="Booking and Tools" ground="paper" />
          <SectionLink to="/services/business-email" label="Business Email" ground="paper" />
        </div>
      </ServiceSection>

      <ServiceSection
        id="paying"
        ground="band"
        eyebrow="Paying"
        title="How paying works."
        lede="The build is paid before it starts. The monthly starts the same day."
      >
        <FactMesh items={HOW_PAYING_WORKS} ground="band" columns={{ base: 1, sm: 2, lg: 4 }} />
      </ServiceSection>

      <ServiceSection
        id="questions"
        ground="paper"
        eyebrow="Questions"
        title="What people ask before they decide."
      >
        <div className={`border-t ${PAPER.rule}`}>
          {QUESTIONS.map((item, index) => (
            <article
              key={item.q}
              className={`grid gap-4 border-b py-7 lg:grid-cols-[1fr_1.4fr] lg:gap-12 ${PAPER.rule}`}
            >
              <div className="flex items-baseline gap-5">
                <span className={`font-mono text-[11px] tabular-nums tracking-tight ${PAPER.meta}`}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="text-[17px] font-medium tracking-tight text-ink-paper sm:text-[19px]">
                  {item.q}
                </h3>
              </div>
              <p className={`text-[15px] leading-relaxed sm:text-[16px] ${PAPER.body}`}>{item.a}</p>
            </article>
          ))}
        </div>
        <div className="mt-8">
          <SectionLink to="/faq" label="More Questions" ground="paper" />
        </div>
      </ServiceSection>

      <CtaBanner
        eyebrow="Let’s Talk"
        heading="Know the price."
        accentText="Start the work."
        description="Pick your trade and the page fills in around it. The plan and the price come first, then the build is paid for and the work starts."
        primaryLabel="Start a Project"
        primaryTo="/start"
        secondaryLabel="See the Services"
        secondaryTo="/services"
      />
    </div>
  )
}
