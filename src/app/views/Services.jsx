import { m } from 'framer-motion'
import { Check, Globe, RefreshCw, Search, Shield, Smartphone, Zap } from 'lucide-react'
import { MarkFrame, MarkGuard, MarkPanel, MarkRefit } from '@components/marks'
import PageHero from '@components/PageHero'
import BrowserMockup from '@components/BrowserMockup'
import CtaBanner from '@components/CtaBanner'
import Mesh from '@components/Mesh'
import Seo from '@components/Seo'
import { fadeInUp, staggerChild } from '@constants/animations'
import { GROUNDS } from '@constants/grounds'
import { SERVICE_LINES } from '@data/services'
import { EXTRA_SERVICES } from '@data/serviceDetail'
import { AREA_SERVED, BUSINESS_ID, SERVICE_AREAS, SITE_URL, breadcrumbSchema } from '@constants/seo'
import { useScrollParallax } from '@hooks/useScrollParallax'
import SpotlightCard from '@reactbits/SpotlightCard/SpotlightCard'
import { AccentGradient } from '@reactbits/kit'
import ServiceCards from './services/ServiceCards'
import SectionLink from './services/SectionLink'

// What each service line's row says, keyed by the slug the line carries in
// `@data/services`. The name, the anchor, and the link on to the service's own
// page all come from the line itself, so a row cannot name a service the menu
// and the pages do not.
const ROWS = {
  'new-website': {
    mark: MarkFrame,
    description:
      'Designed from scratch around your business and the customers you want walking in. It looks like you, because it was drawn from what you told me on the first call.',
    features: [
      'Designed around your business, not a template',
      'Opened and checked on phones, tablets, and computers',
      'Type, spacing, and motion set by hand',
      'Written in the words your customers search with',
    ],
    mockup: 'default',
  },
  redesign: {
    mark: MarkRefit,
    description:
      'If your site looks dated or isn’t bringing in business, I rebuild it from the ground up so you finally look as good online as you do in person.',
    features: [
      'A new look, built on what the business actually sells',
      'Keep what’s working, drop the clutter',
      'Faster pages on a phone, where most of your visitors are',
      'Cleaned up so Google can read every page',
    ],
    mockup: 'code',
  },
  'online-tools': {
    mark: MarkPanel,
    description:
      'Online booking, ordering, customer logins, quote forms, and simple dashboards. Built onto the site and wired into Jobber, Housecall Pro, QuickBooks, or whatever you already run.',
    features: [
      'Checkout through Stripe, Square, or PayPal',
      'Online booking, ordering, and quote forms',
      'Connects to the apps you already use',
      'A slot booked from a phone at ten at night',
    ],
    mockup: 'analytics',
  },
  care: {
    mark: MarkGuard,
    description:
      'Hosting, backups, security, and monitoring, all handled without being asked. A change to a price, a photo, or a page costs nothing and takes a text message.',
    features: [
      'Changes any time, with no fee per change',
      'Security kept current in the background',
      'Watched around the clock with daily backups',
      'A direct line to the person who built it',
    ],
    mockup: 'dashboard',
  },
}

const BAND = GROUNDS.band

const CAPABILITIES = [
  { icon: Smartphone, label: 'Works on every phone' },
  { icon: Search, label: 'Built for Google to read' },
  { icon: Shield, label: 'Locked down and safe' },
  { icon: Globe, label: 'Domain set up for you' },
  { icon: RefreshCw, label: 'Easy content updates' },
  { icon: Zap, label: 'Quick page loads' },
]

// The page a row's mockup is drawn as, for the lines whose work is easiest to
// show on one. The rest sit on the home page of the site they stand for.
const MOCKUP_URLS = { redesign: '/before-after', 'online-tools': '/performance' }

// Scroll-driven row — the BrowserMockup column drifts up across the section's
// scroll window while the copy column stays fixed, which separates the two
// layers as the row passes through view. Each row owns its own scroll progress,
// so rows out of view stay quiet.
//
// The row carries the line's slug as its id, so `/services#<slug>` lands on the
// service it names, and it links on to that service's own page.
function ServiceRow({ line, index }) {
  const row = ROWS[line.slug]
  const Mark = row.mark
  const isReversed = index % 2 === 1
  const { ref, transform } = useScrollParallax({ range: [50, -50] })

  return (
    <m.div
      ref={ref}
      id={line.slug}
      {...staggerChild(index, 0.08)}
      className="grid scroll-mt-28 items-center gap-10 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24"
    >
      <div className={`flex flex-col gap-8 ${isReversed ? 'lg:order-2' : ''}`}>
        <div className="border-hair-paper flex items-baseline justify-between border-b pb-4">
          <span className="font-mono text-[11px] tabular-nums tracking-tight text-accent">
            {String(index + 1).padStart(2, '0')} / {String(SERVICE_LINES.length).padStart(2, '0')}
          </span>
          <Mark className="h-7 w-7 text-accent" />
        </div>
        <div className="flex flex-col gap-5">
          <h2 className="display-4 font-semibold leading-[1.05] tracking-tightest text-ink-paper [text-wrap:balance]">
            {line.name}
          </h2>
          <p className="text-[16px] leading-relaxed text-paper-soft sm:text-[17px]">
            {row.description}
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {row.features.map(feature => (
            <li
              key={feature}
              className="border-hair-paper flex items-start gap-3 border-t pt-3 text-[14px] leading-snug text-paper-soft"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-accent" strokeWidth={2} />
              {feature}
            </li>
          ))}
        </ul>
        <div>
          <SectionLink to={line.path} label="What This Covers" ground="paper" />
        </div>
      </div>
      <m.div
        style={{ transform }}
        className={`will-change-transform ${isReversed ? 'lg:order-1' : ''}`}
      >
        <BrowserMockup
          url={`yourbusiness.com${MOCKUP_URLS[line.slug] || ''}`}
          variant={row.mockup}
        />
      </m.div>
    </m.div>
  )
}

export default function Services() {
  return (
    <div>
      <Seo
        title="Small Business Website Services — Baytown, TX"
        description="Custom websites, redesigns, online booking, and hosting for shops, restaurants, trades, and local pros around Baytown and Houston, built by one person."
        path="/services"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            serviceType: 'Web Development',
            name: 'Small business websites and online tools',
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: 'Small business website services',
              itemListElement: SERVICE_LINES.map(line => ({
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
      <PageHero
        eyebrow="What I Do"
        title="One person builds it, hosts it, and answers when you call."
        description="Custom websites, redesigns, and online tools for shops, restaurants, trades, and pros around Baytown and the Houston area. You get a plan and a price before any work starts."
      />

      <section className="section-y relative overflow-hidden bg-paper">
        <div className="grid-blueprint-paper-fine absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="container-rail relative">
          <div className="divide-hair-paper border-hair-paper divide-y border-y">
            {SERVICE_LINES.map((line, i) => (
              <ServiceRow key={line.slug} line={line} index={i} />
            ))}
          </div>

          <m.div {...fadeInUp} className="mt-24">
            <div className="border-hair-paper mb-10 border-b pb-8">
              <p className="section-label mb-4 text-accent">Also on Offer</p>
              <h2 className="display-4 font-semibold leading-[1.05] tracking-tightest text-ink-paper [text-wrap:balance]">
                Mail on your own domain, and getting found.
              </h2>
            </div>
            <ServiceCards pages={EXTRA_SERVICES} ground="paper" columns={{ base: 1, sm: 2 }} />
          </m.div>
        </div>
      </section>

      <section
        data-ground="band"
        className="border-hair section-y relative overflow-hidden border-t bg-bg text-ink"
      >
        <div className="grid-blueprint absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="container-rail relative">
          <m.div {...fadeInUp} className="border-hair mb-12 border-b pb-8">
            <p className="section-label mb-4 text-accent">Comes with Every Site</p>
            <h2 className="display-4 font-semibold leading-[1.05] tracking-tightest text-ink [text-wrap:balance]">
              Six things you never have to ask for.
            </h2>
          </m.div>
          <Mesh items={CAPABILITIES} ground="band" columns={{ base: 2, md: 3, lg: 6 }}>
            {(cap, i, cell) => {
              const Icon = cap.icon
              return (
                <m.div
                  key={cap.label}
                  {...staggerChild(i, 0.04)}
                  className={`${BAND.surface} ${cell}`}
                >
                  <SpotlightCard
                    className="flex h-full flex-col gap-3 bg-transparent p-5 text-left"
                    spotlightColor="var(--spotlight)"
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="h-4 w-4 text-accent" strokeWidth={1.5} />
                      <span
                        className={`font-mono text-[11px] tabular-nums tracking-tight ${BAND.meta}`}
                      >
                        {String(i + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <span className={`text-[13px] font-medium leading-snug ${BAND.title}`}>
                      {cap.label}
                    </span>
                  </SpotlightCard>
                </m.div>
              )
            }}
          </Mesh>
          <div className="mt-10">
            <SectionLink to="/pricing" label="What It Costs" ground="band" />
          </div>
        </div>
      </section>

      <section className="border-hair-paper section-y relative overflow-hidden border-t bg-paper">
        <div className="grid-blueprint-paper-fine absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="container-rail relative">
          <m.div {...fadeInUp} className="grid items-end gap-10 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="section-label mb-6 text-accent">Where I Work</p>
              <h2 className="display-4 font-semibold leading-[1.05] tracking-tightest text-ink-paper [text-wrap:balance]">
                Local businesses across
                <br />
                <AccentGradient>the Houston area.</AccentGradient>
              </h2>
            </div>
            <p className="max-w-md text-[16px] leading-relaxed text-paper-soft lg:text-right">
              Based in Baytown, TX. I work with shops, restaurants, trades, contractors, and
              independent pros across the surrounding towns and neighborhoods.
            </p>
          </m.div>

          <m.div
            {...fadeInUp}
            transition={{ delay: 0.1 }}
            className="border-hair-paper mt-10 flex flex-wrap gap-x-3 gap-y-2 border-t pt-8"
          >
            {SERVICE_AREAS.map(area => (
              <span key={area} className="chip-static">
                {area}
              </span>
            ))}
          </m.div>
        </div>
      </section>

      <CtaBanner
        eyebrow="Let’s Talk"
        heading="Get a plan"
        accentText="and a price."
        description="Tell me what the business needs. I answer myself, usually within the hour, and you get the plan and the price before any work starts."
        primaryLabel="Start a Project"
        primaryTo="/start"
        secondaryLabel="See the Price"
        secondaryTo="/pricing"
      />
    </div>
  )
}
