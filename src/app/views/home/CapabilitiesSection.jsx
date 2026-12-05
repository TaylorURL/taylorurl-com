import { m } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { fadeInUp, staggerChild } from '@constants/animations'
import {
  PORTFOLIO_AVERAGES,
  PORTFOLIO_PROJECTS,
  formatMeasuredDate,
  portfolioPreviewSrc,
} from '@data/portfolio'
import { PROCESS_TIMELINE } from '@data/home'
import { useTheme } from '@hooks/useTheme'

/**
 * What the studio does, shown rather than described.
 *
 * A list of services is a list of claims, and every studio's list says the same
 * four things. So each card carries the actual artefact: a client's site as it
 * draws on a phone and on a desktop, a score taken from Google's own report
 * with the day it was taken, and the board that watches those sites after they
 * launch. A reader can click through to any of it.
 *
 * Nothing on these cards is a figure written for the page. The scores come from
 * the committed portfolio entry with the day they were measured, and the
 * pictures are the captures the portfolio itself renders.
 */

/** The client whose site the first card shows, and the one the score comes from. */
const SHOWN = 'baytowngokarts.com'
const MEASURED = 'djrxexcellence.com'

const projectFor = displayUrl => PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === displayUrl)

/**
 * A capability card: a heading, a sentence, a way in, and the thing itself.
 *
 * The artefact sits on a lit plane rather than inside a second box. A card that
 * draws a border around its own picture reads as two panels; a plane the
 * picture stands on and runs out of reads as a view of something larger, which
 * is what lets four cards of different heights still scan as a set.
 *
 * The corner mark is the card's affordance and not a second control: it belongs
 * to the same link the label does, so the card offers one tab stop and one
 * destination however many places the pointer can find it.
 */
function Card({ title, blurb, to, cta, children, index, wide }) {
  return (
    <m.article
      {...staggerChild(index, 0.06)}
      className={`card-lift group/card relative flex flex-col overflow-hidden bg-paper ${
        wide ? 'md:col-span-2' : ''
      }`}
    >
      <div className="flex flex-col gap-3 p-8 pr-16 sm:p-10 sm:pr-20">
        <h3 className="display-6 font-semibold leading-[1.15] tracking-tight text-ink-paper [text-wrap:balance]">
          {title}
        </h3>
        <p className="max-w-[48ch] text-[15px] leading-relaxed text-paper-soft">{blurb}</p>
        <Link
          to={to}
          className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 self-start text-[14px] font-semibold text-accent transition-colors duration-200 hover:text-[color:var(--accent-hi)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] active:scale-[0.97]"
        >
          {cta}
          <span
            aria-hidden="true"
            className="border-hair-paper-strong text-paper-faint absolute right-8 top-8 flex h-8 w-8 items-center justify-center rounded-[var(--r-control)] border bg-[color:var(--paper-field)] transition-colors duration-200 before:absolute before:-inset-1.5 before:content-[''] group-hover/card:border-[color:var(--accent)] group-hover/card:bg-accent group-hover/card:text-[color:var(--on-accent)] sm:right-10 sm:top-10"
          >
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </Link>
      </div>
      {children}
    </m.article>
  )
}

/** The tinted foot, for a card whose artefact is a line of text. */
function Foot({ children, className = '' }) {
  return <div className={`card-foot mt-auto ${className}`}>{children}</div>
}

/** The lit plane, for a card with a real object to stand on it. */
function Plane({ children, className = '' }) {
  return <div className={`card-plane mt-auto ${className}`}>{children}</div>
}

/**
 * The client's own site on the plane, in the two shapes it has to work in.
 *
 * The desktop capture is laid out wider than the card and pushed off the right
 * edge, so the plane cuts it: the reader sees a website continuing past the
 * frame rather than a screenshot centred in a margin. The phone stands in front
 * of it at its own height, which is what makes the pair read as two objects on
 * one surface instead of two pictures on one background.
 */
function SitePreview({ project }) {
  return (
    <Plane className="px-8 pt-10 sm:px-10 sm:pt-12">
      <div className="relative ml-[22%] sm:ml-[26%]">
        <img
          src={portfolioPreviewSrc(project, 'desktop')}
          alt={`The ${project.name} website on a desktop`}
          width="1200"
          height="750"
          loading="lazy"
          decoding="async"
          className="plane-shot block w-[150%] max-w-none sm:w-[135%]"
        />
        <img
          src={portfolioPreviewSrc(project, 'phone')}
          alt="The same site on a phone"
          width="390"
          height="844"
          loading="lazy"
          decoding="async"
          className="plane-shot-near absolute -left-[18%] bottom-[-2.5rem] w-[26%] sm:-left-[20%] sm:w-[24%]"
        />
      </div>
    </Plane>
  )
}

/**
 * One measured score, in the shape the report gives it.
 *
 * The figures stand on their own paper inset into the plane rather than being
 * set directly on it, because a number is read rather than looked at and
 * saturated colour behind small type costs more than it pays.
 *
 * Both numbers and the date are read off the committed portfolio entry, so the
 * card cannot drift from what the site actually scored.
 */
function Score({ project }) {
  const rows = [
    { label: 'Mobile', value: project.pagespeed.mobile },
    { label: 'Desktop', value: project.pagespeed.desktop },
  ]
  return (
    <Plane className="p-8 sm:p-10">
      <div className="plane-inset p-6 sm:p-7">
        <p className="text-[13px] font-medium text-paper-soft">{project.name}</p>
        <dl className="mt-5 grid grid-cols-2 gap-6">
          {rows.map(row => (
            <div key={row.label}>
              <dt className="text-paper-faint text-[13px]">{row.label}</dt>
              <dd className="display-3 mt-1 font-mono tabular-nums leading-none tracking-tight text-ink-paper">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-5 text-[13px] leading-relaxed text-[color:var(--plane-ink-soft)]">
        Google PageSpeed, {formatMeasuredDate(project.pagespeed.measured)}. Run it on any site here.
      </p>
    </Plane>
  )
}

/**
 * The board itself, in the palette the reader is already in.
 *
 * The shot is a capture of a real page rather than a drawing of one, so it
 * carries the ground it was taken on. Both palettes are captured, and the card
 * shows the one matching the setting, which is what keeps a white rectangle
 * from standing in the middle of a dark page.
 *
 * The card never gives the shot more than a few hundred points of width, so the
 * full capture is worth its weight only to a screen dense enough to spend them:
 * every other screen takes the narrow cut, which is a third of the bytes for a
 * picture nobody can tell apart from the wide one.
 */
function StatusBoardShot() {
  const { resolved } = useTheme()
  const shot = resolved === 'dark' ? '/home/status-board-dark' : '/home/status-board'
  return (
    <Plane className="px-8 pt-10 sm:px-10 sm:pt-12">
      <img
        src={`${shot}.webp`}
        srcSet={`${shot}-768.webp 768w, ${shot}.webp 1200w`}
        sizes="(min-width: 640px) 384px, 92vw"
        alt="The status board, showing every site under care and its uptime"
        width="1200"
        height="750"
        loading="lazy"
        decoding="async"
        className="plane-shot block w-[128%] max-w-none"
      />
    </Plane>
  )
}

/**
 * The six steps, drawn on the plane as type rather than as a picture of type.
 *
 * A capture would carry its own white ground into a dark page and would be
 * unreadable to anything that reads text, so the steps are set in markup: an
 * ordered list, ruled into columns at the width where six fit and stacked
 * below it, taking the plane's own ink in whichever palette the reader chose.
 *
 * The gap-px grid over a hairline ground is what draws the rules, so the same
 * markup rules vertically in a row and horizontally in a stack without a
 * second set of borders to keep in agreement.
 */
function ProcessTimeline() {
  return (
    <ol className="plane-inset grid grid-cols-1 gap-px overflow-hidden bg-[color:var(--plane-hairline)] sm:grid-cols-3 lg:grid-cols-6">
      {PROCESS_TIMELINE.map(step => (
        <li
          key={step.step}
          className="flex flex-col gap-3 bg-[color:var(--paper-field)] p-5 sm:p-6"
        >
          <span className="font-mono text-[13px] font-semibold leading-none text-accent">
            {step.step}
          </span>
          <span className="h-1.5 w-1.5 bg-accent" aria-hidden="true" />
          <span className="text-[15px] font-semibold leading-snug tracking-tight text-[color:var(--plane-ink)] [text-wrap:balance]">
            {step.title}
          </span>
          <span className="mt-auto font-mono text-[12px] leading-none text-[color:var(--plane-ink-soft)]">
            {step.duration}
          </span>
        </li>
      ))}
    </ol>
  )
}

export default function CapabilitiesSection() {
  const shown = projectFor(SHOWN)
  const measured = projectFor(MEASURED)

  return (
    <section className="section-y-lg border-hair-paper relative overflow-hidden border-t bg-paper">
      <div className="grid-blueprint-paper-fine absolute inset-0 opacity-40" aria-hidden="true" />
      <div className="container-rail relative">
        <m.h2
          {...fadeInUp}
          className="display-3 max-w-[20ch] font-semibold leading-[1.06] tracking-tightest text-ink-paper [text-wrap:balance]"
        >
          Every site on this page is live.{' '}
          <span className="text-paper-soft">
            Built for a business nearby, and I still look after every one of them.
          </span>
        </m.h2>

        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {shown ? (
            <Card
              index={0}
              wide
              to="/portfolio"
              cta="See the Work"
              title="Built for the phone first"
              blurb="Most people find you on a phone. If the site fights them there, they leave. Yours is built for that screen first, then opened up for a desktop."
            >
              <SitePreview project={shown} />
            </Card>
          ) : null}

          {measured?.pagespeed ? (
            <Card
              index={1}
              to="/services/seo"
              cta="Run the Report"
              title="Scores you can check yourself"
              blurb={`Google grades every site on four things, and the report is free. The client sites average ${PORTFOLIO_AVERAGES.mobile} on mobile and ${PORTFOLIO_AVERAGES.desktop} on desktop.`}
            >
              <Score project={measured} />
            </Card>
          ) : null}

          <Card
            index={2}
            to="/console/status"
            cta="Open the Board"
            title="Watched after launch"
            blurb="Every site I look after reports its uptime and its errors to a page anyone can open. When something breaks, I know before you call."
          >
            <StatusBoardShot />
          </Card>

          <Card
            index={3}
            wide
            to="/process"
            cta="See the Process"
            title="One person, start to finish"
            blurb="You talk to whoever is building it. No account manager in between, and the same person answering after launch as before it."
          >
            <Foot className="p-8 sm:p-10">
              <p className="max-w-[52ch] text-[15px] leading-relaxed text-paper-soft">
                Six steps from your first message to launch day, and you see the site at every one
                of them.
              </p>
            </Foot>
            <Plane className="px-8 pb-10 pt-10 sm:px-10 sm:pb-12 sm:pt-12">
              <ProcessTimeline />
            </Plane>
          </Card>
        </div>
      </div>
    </section>
  )
}
