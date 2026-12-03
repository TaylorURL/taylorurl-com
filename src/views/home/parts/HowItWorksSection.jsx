import { HOW_IT_WORKS_STEPS } from '@constants/pages/HomeConstants'
import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { AccentGradient } from '@components/reactbits/AccentGradient'
import PaletteShot from '@components/mockups/PaletteShot'
import Reveal from '@components/page-bands/Reveal'
import CaptureShot from './CaptureShot'
import { IS_SECOND_SITE } from '../../../../lib/constants/site/CurrentSiteConstants.js'

// Dashed rules, because solid ones this long read as table edges.
// The second site shows no artifacts: it has no portfolio, and these are the studio's pages.

const LAUNCHED = 'hollingsheadharbor.com'

// Each capture exists in light and dark so it matches the plane's setting.
// Regenerate with `npm run capture:process-shots`.
function PageShot({ shot, alt }) {
  return (
    <PaletteShot
      base={`/home/${shot}`}
      narrow={760}
      alt={alt}
      width={1520}
      height={950}
      sizes="(min-width: 1024px) 460px, 92vw"
      className="plane-shot w-[118%] max-w-none"
    />
  )
}

function artefactFor(index, launched) {
  if (index === 0)
    return <PageShot shot="step-enquiry" alt="The enquiry form, with the fields it asks for" />
  if (index === 1)
    return <PageShot shot="step-plan" alt="The plan and price step, with your part and mine" />
  return launched ? (
    <CaptureShot
      project={launched}
      device="desktop"
      alt={`The ${launched.name} website, live`}
      className="plane-shot block w-[118%] max-w-none"
    />
  ) : null
}

function Step({ item, index, launched }) {
  return (
    <Reveal as="li" className="flex flex-col">
      <div className="flex items-center gap-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-[var(--r-control)] bg-[color:var(--wash-accent)] font-mono text-[13px] font-semibold leading-none text-accent">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="section-label-sm text-paper-faint">{item.stage}</span>
      </div>

      {/* The bar stops at the title; running down the paragraph it would read as a pull quote. */}
      <h3 className="display-6 mt-7 font-semibold leading-[1.2] tracking-tight text-ink-paper [text-wrap:balance]">
        {item.title}
      </h3>
      <p className="mt-4 max-w-[42ch] text-[15px] leading-relaxed text-paper-soft">
        {item.description}
      </p>

      {IS_SECOND_SITE ? null : (
        <div className="panel-plane mt-9 px-6 pt-7 sm:px-7 sm:pt-8 lg:mt-auto">
          {artefactFor(index, launched)}
        </div>
      )}
    </Reveal>
  )
}

export default function HowItWorksSection() {
  const launched = PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === LAUNCHED)

  return (
    <section className="section-y-lg border-hair-paper relative overflow-hidden border-t bg-paper">
      <div className="container-rail relative">
        <div className="border-hair-paper grid items-end gap-10 border-b pb-12 lg:grid-cols-[1.4fr_1fr]">
          {IS_SECOND_SITE ? (
            <>
              <Reveal>
                <p className="section-label mb-5 text-accent">{HOME.how.eyebrow}</p>
                <h2 className="display-2 font-semibold leading-[1.02] tracking-tightest text-ink-paper [text-wrap:balance]">
                  {HOME.how.headingLine} <br />
                  <AccentGradient>{HOME.how.accentText}</AccentGradient>
                </h2>
              </Reveal>
              <Reveal
                as="p"
                className="max-w-md text-[16px] leading-relaxed text-paper-soft lg:text-right"
              >
                {HOME.how.lede}
              </Reveal>
            </>
          ) : (
            <>
              <Reveal>
                <p className="section-label mb-5 text-accent">Process</p>
                <h2 className="display-2 font-semibold leading-[1.02] tracking-tightest text-ink-paper [text-wrap:balance]">
                  How it works <br />
                  <AccentGradient>in three steps.</AccentGradient>
                </h2>
              </Reveal>
              <Reveal
                as="p"
                className="max-w-md text-[16px] leading-relaxed text-paper-soft lg:text-right"
              >
                First message to live website, usually two to four weeks, and I keep it online after
                that.
              </Reveal>
            </>
          )}
        </div>

        <div className="relative mt-14">
          {/* Rules sit over the gutters; padding columns for them would make the three shots different heights. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden grid-cols-3 gap-x-12 lg:grid"
          >
            <div />
            <div className="border-hair-paper -ml-6 border-l border-dashed" />
            <div className="border-hair-paper -ml-6 border-l border-dashed" />
          </div>

          <ol className="grid gap-x-12 gap-y-14 lg:grid-cols-3 lg:gap-y-0">
            {HOW_IT_WORKS_STEPS.map((item, i) => (
              <Step key={item.step} item={item} index={i} launched={launched} />
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
