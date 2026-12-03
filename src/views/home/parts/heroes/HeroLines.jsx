import { m } from 'framer-motion'
import { EASE, rise } from '@constants/animations/AnimationConstants'
import { AccentGradient } from '@components/reactbits/AccentGradient'
import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import HeroActions from './HeroActions'

// No picture on purpose: these services have nothing real to show, so the offer is set as text.
export default function HeroLines() {
  return (
    <section className="relative isolate flex min-h-[100svh] items-center overflow-hidden pt-24 text-ink">
      <div className="container-rail relative pb-20">
        <m.p {...rise(0)} className="section-label-sm flex items-center gap-3 text-ink-mute">
          <span className="h-1.5 w-1.5 flex-shrink-0 bg-accent" aria-hidden="true" />
          {HOME.hero.eyebrow}
        </m.p>

        <h1 className="display-1 mt-8 font-semibold leading-[0.88] tracking-tightest text-ink [text-wrap:balance]">
          {HOME.hero.headline.map((line, i) => (
            <m.span key={line} {...rise(0.08 + i * 0.08)} className="block">
              {line}{' '}
            </m.span>
          ))}
          <m.span {...rise(0.08 + HOME.hero.headline.length * 0.08)} className="block">
            <AccentGradient>{HOME.hero.headlineAccent}</AccentGradient>
          </m.span>
        </h1>

        {/* The line draws in after all three lines have arrived. */}
        <m.div
          initial={{ transform: 'scaleX(0)' }}
          animate={{ transform: 'scaleX(1)' }}
          transition={{ duration: 0.45, delay: 0.36, ease: EASE }}
          className="border-hair-strong relative mt-12 origin-left border-t"
          aria-hidden="true"
        >
          <span className="absolute left-0 top-0 h-3 w-px bg-accent" />
        </m.div>

        <div className="mt-10 flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          <m.p
            {...rise(0.44)}
            className="max-w-[46ch] text-[17px] leading-relaxed text-ink-soft sm:text-[19px]"
          >
            {HOME.hero.lede}
          </m.p>
          <m.div {...rise(0.52)} className="flex-shrink-0">
            <HeroActions />
          </m.div>
        </div>
      </div>
    </section>
  )
}
