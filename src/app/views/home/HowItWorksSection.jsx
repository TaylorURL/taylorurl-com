import { m } from 'framer-motion'
import { fadeInUp, staggerChild } from '@constants/animations'
import { HOW_IT_WORKS_STEPS } from '@data/home'
import { AccentGradient } from '@reactbits/kit'

/**
 * The three steps, drawn as a sequence rather than as three cards that happen
 * to be next to each other.
 *
 * The numerals stand on the same lit plane the capability cards use, which is
 * what ties the two sections together, and a rule runs between them at the
 * height of the tiles so the eye is handed from one step to the next instead of
 * having to work out the order from the numbers.
 *
 * The rule is drawn behind the tiles and only at the width where the steps sit
 * in a row; stacked on a phone it would be a line running through nothing.
 */
export default function HowItWorksSection() {
  return (
    <section className="section-y-lg border-hair-paper relative overflow-hidden border-t bg-paper">
      <div className="grid-blueprint-paper-fine absolute inset-0 opacity-40" aria-hidden="true" />
      <div className="container-rail relative">
        <m.div
          {...fadeInUp}
          className="border-hair-paper grid items-end gap-10 border-b pb-12 lg:grid-cols-[1.4fr_1fr]"
        >
          <div>
            <p className="section-label mb-5 text-accent">Process</p>
            <h2 className="display-2 font-semibold leading-[1.02] tracking-tightest text-ink-paper [text-wrap:balance]">
              How it works
              <br />
              <AccentGradient>in three steps.</AccentGradient>
            </h2>
          </div>
          <p className="max-w-md text-[16px] leading-relaxed text-paper-soft lg:text-right">
            First message to live website, usually two to four weeks. One person to talk to, and I
            keep it online after that.
          </p>
        </m.div>

        <div className="relative mt-16 grid gap-5 md:grid-cols-3">
          <div
            aria-hidden="true"
            className="bg-hair-paper absolute left-0 right-0 top-[6.75rem] hidden h-px md:block"
          />
          {HOW_IT_WORKS_STEPS.map((item, i) => (
            <m.div
              key={item.step}
              {...staggerChild(i, 0.08)}
              className="card-lift relative flex flex-col justify-between gap-8 bg-paper p-8 sm:p-10"
            >
              <div className="flex flex-col gap-8">
                <div className="flex items-center justify-between gap-4">
                  <span className="panel-plane flex h-[3.75rem] w-[3.75rem] items-center justify-center font-mono text-[1.6rem] font-semibold leading-none text-[color:var(--plane-ink)]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="section-label-sm text-paper-faint">{item.stage}</span>
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="display-6 font-semibold leading-tight tracking-tight text-ink-paper [text-wrap:balance]">
                    {item.title}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-paper-soft">{item.description}</p>
                </div>
              </div>
            </m.div>
          ))}
        </div>
      </div>
    </section>
  )
}
