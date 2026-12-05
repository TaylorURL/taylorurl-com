import { m } from 'framer-motion'
import { Code2, Headphones, Zap, Shield, Heart, Users, Monitor } from 'lucide-react'
import PageHero from '@components/PageHero'
import CtaSection from '@components/CtaSection'
import Seo from '@components/Seo'
import { MAX_MS, fadeInUp, staggerChild } from '@constants/animations'
import { BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo'
import { CLIENT_PROJECTS, PORTFOLIO_AVERAGES } from '@data/portfolio'
import { useScrollParallax } from '@hooks/useScrollParallax'
import { BIO_TITLE } from '@lib/mail/bio.js'
import SpotlightCard from '@reactbits/SpotlightCard/SpotlightCard'
import CountUp from '@reactbits/CountUp/CountUp'
import { AccentGradient } from '@reactbits/kit'

const VALUES = [
  {
    icon: Code2,
    title: 'Nobody else has this site',
    description:
      'Your site starts as an empty file, not a theme with your logo dropped into it. Nothing on it loads that you did not ask for, and it looks like your shop instead of the one across town.',
  },
  {
    icon: Headphones,
    title: 'You talk to me directly',
    description:
      'There is nobody between us. You send a message, it lands on my phone, and the answer usually comes back inside the hour.',
  },
  {
    icon: Zap,
    title: 'Live in two to four weeks',
    description:
      'Most sites go live inside a month. The time goes into building the thing rather than into meetings about building it. You tell me about the business, I get to work.',
  },
  {
    icon: Shield,
    title: 'Built for local businesses',
    description:
      'Plumbers, barbers, printers, restaurants, contractors. Businesses that get looked up on a phone before anyone walks in, and that need one person to call when the hours change.',
  },
]

// The two measured figures are read off the portfolio rather than written here.
// Both were literals, and both were the kind of literal nobody revisits: one
// re-measured client left this page averaging a set of scores the portfolio no
// longer held, and a twelfth client would have left it counting eleven.
const STATS = [
  { value: '2-4', unit: 'wk', label: 'Average Build Time' },
  { to: PORTFOLIO_AVERAGES.mobile, suffix: '', unit: '', label: 'Average PageSpeed, Mobile' },
  { to: CLIENT_PROJECTS.length, suffix: '', unit: '', label: 'Client Sites Live' },
  { value: '<1', unit: 'hr', label: 'Typical Reply Time' },
]

const PROCESS = [
  {
    num: '01',
    title: 'You reach out',
    description:
      'Tell me about the business and what you need. A few sentences is plenty — no thirty-field intake form.',
    you: 'Send me a message',
    me: 'Reply usually within the hour',
  },
  {
    num: '02',
    title: 'I plan it out',
    description:
      'A written plan comes back with the price on it. Nothing gets built until you tell me the plan is right.',
    you: 'Look it over and give feedback',
    me: 'Send a plan and a price in writing',
  },
  {
    num: '03',
    title: 'I build it',
    description:
      'You watch it come together on a preview link rather than in a status email. Say the word at any point and I change it there and then.',
    you: 'Review and request changes',
    me: 'Build, test, and polish',
  },
  {
    num: '04',
    title: 'Launch and look after it',
    description:
      'Your site goes live. Hosting, backups and updates stay on my side, so nothing technical ever lands on your desk.',
    you: 'Run the business',
    me: 'Keep everything running',
  },
]

export default function About() {
  // Scroll-driven parallax — the stats column rises as the story section
  // scrolls past, creating depth against the narrative copy beside it.
  const { ref: storyRef, transform: statsTransform } = useScrollParallax({
    range: [50, -50],
  })

  return (
    <div>
      <Seo
        title="About Trenton Taylor — Baytown Web Designer"
        description="I'm Trenton Taylor, an independent Baytown, TX web designer building custom websites for shops, trades, and small businesses across the Houston area."
        path="/about"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            url: `${SITE_URL}/about`,
            mainEntity: { '@id': BUSINESS_ID },
            about: {
              '@type': 'Person',
              '@id': `${SITE_URL}/#trenton`,
              name: 'Trenton Taylor',
              jobTitle: BIO_TITLE,
              worksFor: { '@id': BUSINESS_ID },
              url: `${SITE_URL}/about`,
            },
          },
        ]}
      />
      <PageHero
        eyebrow="About Me"
        title="One person builds your site and keeps it running."
        description="I'm Trenton Taylor. TaylorURL LLC is one person: I take the first call, and I am still the one you message when something needs to change. I work with shops and trades around Baytown and the Houston area."
      />

      <section ref={storyRef} className="section-y relative overflow-hidden bg-paper">
        <div className="grid-blueprint-paper-fine absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="container-rail relative">
          <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
            <m.div {...fadeInUp} className="flex flex-col gap-6">
              <p className="section-label text-accent">My Story</p>
              <h2 className="display-3 font-semibold leading-[1.04] tracking-tightest text-ink-paper [text-wrap:balance]">
                Baytown shops end up with one of two websites.
              </h2>
              <div className="space-y-6 text-[17px] leading-relaxed text-paper-soft">
                <p>
                  One is an agency build that cost more than the shop could justify and looks like
                  every other site that agency sells. The other went up on a free builder years back
                  and still shows hours that changed a while ago.
                </p>
                <p>
                  I started TaylorURL in Baytown to be the third option. I build the site myself and
                  stay the person who answers when it needs to change. There is nobody here to hand
                  you off to.
                </p>
                <p>
                  Hosting, backups, monitoring and the small content changes are in the price, and
                  the price stays where it started. The domain is yours and stays in your name.
                </p>
              </div>
            </m.div>

            {/* The drift and the reveal both want a transform on this
                element, and an explicit one wins outright over a variant's, so
                held together the reveal's travel is dropped without saying so.
                The drift takes the outer element, the reveal the inner one. */}
            <m.div style={{ transform: statsTransform }} className="will-change-transform">
              <m.div {...fadeInUp} transition={{ ...fadeInUp.transition, delay: 0.1 }}>
                <p className="section-label-sm text-paper-faint mb-5">The Numbers</p>
                <div className="panel-static bg-hair-paper grid grid-cols-2 gap-px overflow-hidden">
                  {STATS.map(stat => (
                    <div key={stat.label} className="bg-paper p-6">
                      <div className="display-4 font-mono font-semibold leading-none text-ink-paper">
                        {stat.to ? (
                          <>
                            <CountUp to={stat.to} duration={MAX_MS} />
                            {stat.suffix}
                          </>
                        ) : (
                          stat.value
                        )}
                        {stat.unit && <span className="text-accent">{stat.unit}</span>}
                      </div>
                      <div className="section-label-sm text-paper-faint mt-3">{stat.label}</div>
                    </div>
                  ))}
                </div>

                <div className="panel-static mt-3 bg-paper p-6">
                  <div className="flex items-start gap-3">
                    <Heart className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent" strokeWidth={1.5} />
                    <div>
                      <p className="section-label-sm text-accent">Baytown, TX</p>
                      <p className="mt-2 text-[14px] leading-relaxed text-paper-soft">
                        Working with local businesses around Baytown, Mont Belvieu, Channelview,
                        Crosby, La Porte, Deer Park, Pasadena, and the rest of the Houston area. The
                        whole project happens by phone, text, and email — no in-person meetings
                        required.
                      </p>
                    </div>
                  </div>
                </div>
              </m.div>
            </m.div>
          </div>
        </div>
      </section>

      <section
        data-ground="band"
        className="border-hair section-y relative overflow-hidden border-t bg-bg text-ink"
      >
        <div className="grid-blueprint absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="container-rail relative">
          <m.div
            {...fadeInUp}
            className="border-hair grid items-end gap-10 border-b pb-12 lg:grid-cols-[1.4fr_1fr]"
          >
            <div>
              <p className="section-label mb-6 block text-accent">How I Work</p>
              <h2 className="display-3 font-semibold leading-[1.02] tracking-tightest text-ink [text-wrap:balance]">
                Why owners
                <br />
                <AccentGradient>work with me.</AccentGradient>
              </h2>
            </div>
            <p className="max-w-md text-[16px] leading-relaxed text-ink-soft lg:text-right">
              Four things I won&apos;t budge on, whatever the shop does and whatever the site costs.
            </p>
          </m.div>

          <div className="panel-static bg-hair mt-12 grid gap-px overflow-hidden md:grid-cols-2">
            {VALUES.map((item, i) => {
              const Icon = item.icon
              return (
                <m.div key={item.title} {...staggerChild(i, 0.06)}>
                  <SpotlightCard
                    className="group flex h-full flex-col gap-6 bg-bg p-8 sm:p-10"
                    spotlightColor="var(--spotlight)"
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono text-[10px] tabular-nums tracking-tight text-ink-faint">
                        {String(i + 1).padStart(2, '0')} / 04
                      </span>
                      <Icon
                        className="h-5 w-5 text-ink transition-colors duration-200 ease-out-soft group-hover:text-accent"
                        strokeWidth={1.5}
                      />
                    </div>
                    <div>
                      <h3 className="mb-3 text-[22px] font-semibold leading-tight tracking-tight text-ink">
                        {item.title}
                      </h3>
                      <p className="text-[15px] leading-relaxed text-ink-soft">
                        {item.description}
                      </p>
                    </div>
                  </SpotlightCard>
                </m.div>
              )
            })}
          </div>
        </div>
      </section>

      <section className="border-hair-paper section-y relative overflow-hidden border-t bg-paper">
        <div className="grid-blueprint-paper-fine absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="container-rail relative">
          <m.div
            {...fadeInUp}
            className="border-hair-paper grid items-end gap-10 border-b pb-12 lg:grid-cols-[1.4fr_1fr]"
          >
            <div>
              <p className="section-label mb-6 block text-accent">Process</p>
              <h2 className="display-3 font-semibold leading-[1.02] tracking-tightest text-ink-paper [text-wrap:balance]">
                Four steps from
                <br />
                <AccentGradient>first call to launch.</AccentGradient>
              </h2>
            </div>
            <p className="max-w-md text-[16px] leading-relaxed text-paper-soft lg:text-right">
              This is the whole build, start to finish. There is no twelve-step onboarding behind
              it.
            </p>
          </m.div>

          <div className="panel-static bg-hair-paper mt-12 grid gap-px overflow-hidden md:grid-cols-2">
            {PROCESS.map((step, i) => (
              <m.div
                key={step.num}
                {...staggerChild(i, 0.06)}
                className="flex flex-col justify-between gap-7 bg-paper p-8 sm:p-10"
              >
                <div className="flex flex-col gap-7">
                  <div className="flex items-baseline justify-between">
                    <span className="text-paper-faint display-3 font-mono font-semibold leading-none">
                      {step.num}
                    </span>
                    <span className="section-label-sm text-accent">Phase / 04</span>
                  </div>
                  <div className="flex flex-col gap-3">
                    <h3 className="text-[22px] font-semibold leading-tight tracking-tight text-ink-paper">
                      {step.title}
                    </h3>
                    <p className="text-[15px] leading-relaxed text-paper-soft">
                      {step.description}
                    </p>
                  </div>
                </div>
                <div className="border-hair-paper grid grid-cols-1 gap-px overflow-hidden border-t pt-5 sm:grid-cols-2">
                  <div className="pr-4">
                    <p className="section-label-sm text-paper-faint mb-2 flex items-center gap-2">
                      <Users className="h-3 w-3" /> You
                    </p>
                    <p className="text-[13px] text-paper-soft">{step.you}</p>
                  </div>
                  <div className="border-hair-paper border-l pl-4">
                    <p className="section-label-sm mb-2 flex items-center gap-2 text-accent">
                      <Monitor className="h-3 w-3" /> Me
                    </p>
                    <p className="text-[13px] text-paper-soft">{step.me}</p>
                  </div>
                </div>
              </m.div>
            ))}
          </div>
        </div>
      </section>

      <CtaSection
        variant="dark"
        eyebrow="Get in Touch"
        title={
          <>
            Tell me about <span className="text-accent">the business</span>.
          </>
        }
        description="A few sentences on what you do and who you want walking in. You get a straight answer on fit, then a plan and a price."
      />
    </div>
  )
}
