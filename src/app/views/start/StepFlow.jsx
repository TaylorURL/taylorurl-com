import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { EASE } from '@constants/animations'
import { GROUND } from './lib/ground'

const DURATION = 0.42

// How far a step travels on its way in and out. Far enough to read as a
// sideways move, short enough that the words stay legible the whole way.
const SHIFT = 56

const PANEL = {
  enter: direction => ({ opacity: 0, x: direction < 0 ? -SHIFT : SHIFT }),
  center: { opacity: 1, x: 0 },
  exit: direction => ({ opacity: 0, x: direction < 0 ? SHIFT : -SHIFT }),
}

const TRAIL_LABEL = 'section-label transition duration-200'

/** A step's number, as the trail and the counter both write it. */
const ordinal = index => String(index + 1).padStart(2, '0')

/** How many steps there are, written the same way. */
const total = steps => String(steps.length).padStart(2, '0')

/**
 * The trail across the top of the frame: every step, its number, and which one
 * the frame is holding.
 *
 * A step already answered is a button back to itself. A step still out of
 * reach is text, so the tab order runs over what can be opened and nothing
 * else.
 */
function StepTrail({ steps, active, reach, onOpen, label }) {
  return (
    <nav aria-label={label} className="mb-12">
      <p className="section-label mb-5 text-accent">
        Step {ordinal(active)} of {total(steps)}
      </p>
      <ol className={`flex flex-wrap items-stretch gap-x-8 border-b pb-4 ${GROUND.rule}`}>
        {steps.map((step, index) => {
          const current = index === active
          const open = index <= reach

          const tone = current
            ? 'text-ink-paper'
            : open
              ? 'text-paper-soft hover:text-accent'
              : 'text-paper-faint'

          return (
            <li key={step.id} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={`h-px w-6 transition duration-200 ${
                  current ? 'bg-accent' : 'bg-[color:var(--paper-hairline-strong)]'
                }`}
              />
              {open ? (
                <button
                  type="button"
                  onClick={() => onOpen(index)}
                  aria-current={current ? 'step' : undefined}
                  className={`${TRAIL_LABEL} ${tone} min-h-[44px]`}
                >
                  {ordinal(index)} {step.label}
                </button>
              ) : (
                <span className={`${TRAIL_LABEL} ${tone} flex min-h-[44px] items-center`}>
                  {ordinal(index)} {step.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/**
 * The configurator frame: one step in it at a time, the trail above it, and
 * the controls that move between them below.
 *
 * The frame keeps its place on the page. A step arrives from the side the
 * visitor is travelling, the step it replaces leaves the other way, and the
 * frame eases between the two heights rather than snapping, so the controls
 * under it stay near the hand that reached for them. Reduced motion collapses
 * both to a swap.
 *
 * A step is answered or it is not, and the control that opens the next one is
 * live only once the current step has its answer. The trail behind the frame
 * stays open, so an answer can be revisited without being lost.
 *
 * Moving the frame moves focus onto the new step's heading, which is what puts
 * a screen reader at the top of the step rather than wherever the last control
 * left it.
 *
 * @param {{ steps: Array<{ id: string, label: string, eyebrow: string,
 *   title: string, description?: string, meta?: React.ReactNode,
 *   answered?: boolean, content: React.ReactNode }> }} props
 */
/**
 * @param {object} props
 * @param {Array} props.steps
 * @param {boolean} [props.atTop] - The configurator is the first thing on the
 *   page rather than something under a hero. It then owes what the hero owed:
 *   clearance under the fixed bar, no rule against it, and the page's one h1.
 * @param {string} [props.label] - What the trail is called to a screen reader.
 *   The frame carries the configurator and each of the free tools, so the name
 *   belongs to whoever mounted it rather than to the frame.
 * @param {number|null} [props.resumeAt] - The step to open on, once. A mount
 *   that restores answers made before a reload arrives at this as a number,
 *   and the frame moves to it rather than opening on a first question the
 *   visitor has already answered.
 * @param {(step: number) => void} [props.onStep] - Told which step the frame is
 *   holding, so a caller that writes the configuration down can write the place
 *   in it too.
 */
export default function StepFlow({
  steps,
  atTop,
  label = 'Configurator steps',
  resumeAt = null,
  onStep,
}) {
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [height, setHeight] = useState(null)
  const panelRef = useRef(null)
  const travelled = useRef(false)

  // The furthest step the answers so far open up. Everything before it has
  // been answered, so clearing an answer pulls the frame back with it.
  let reach = 0
  while (reach < steps.length - 1 && steps[reach].answered) reach += 1

  const active = Math.min(index, reach)
  const step = steps[active]
  const previous = steps[active - 1]
  const next = steps[active + 1]
  const transition = { duration: reduced ? 0 : DURATION, ease: EASE }

  // The height the frame holds, taken from the step standing in it. The step
  // on its way out is out of the flow by then, and content that grows inside a
  // step — a form turning into its confirmation — moves the frame with it.
  useEffect(() => {
    const element = panelRef.current
    if (!element) return undefined

    // Layout pixels rather than the painted box, so a page the browser is
    // scaling reports the height the frame has to hold rather than the height
    // it happens to be drawn at.
    const measure = () => setHeight(element.offsetHeight)
    measure()

    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [active])

  useEffect(() => {
    if (!travelled.current) return
    document.getElementById(`${step.id}-title`)?.focus()
  }, [step.id])

  // An answer taken back closes the steps behind it, and the frame has to come
  // back with them rather than only being clamped for the render. Held apart,
  // giving the answer again would throw the visitor forward to wherever they
  // had reached before they changed their mind.
  useEffect(() => {
    setIndex(current => Math.min(current, reach))
  }, [reach])

  // Answers restored from a previous visit arrive after the first paint, so the
  // step they were left on is taken then. It is clamped by `active` like any
  // other, which is what stops a stale number opening a step the restored
  // answers no longer reach.
  useEffect(() => {
    if (resumeAt === null) return
    setDirection(1)
    setIndex(resumeAt)
  }, [resumeAt])

  useEffect(() => {
    onStep?.(active)
  }, [active, onStep])

  // The panel on its way out releases its node after the one arriving has
  // claimed the slot, so only a mounting node is taken.
  const holdPanel = node => {
    if (node) panelRef.current = node
  }

  const Title = atTop ? 'h1' : 'h2'

  const open = target => {
    if (target === active || target > reach) return
    travelled.current = true
    setDirection(target > active ? 1 : -1)
    setIndex(target)
  }

  // The page's own section rhythm either way. Standing first on the page, the
  // frame takes the extra top clearance a hero takes, because the fixed bar is
  // over it and a rule against the top of the page has nothing to divide.
  return (
    <section
      aria-labelledby={`${step.id}-title`}
      className={`section-y relative overflow-hidden ${
        atTop ? 'pt-28 sm:pt-36' : 'border-t'
      } ${GROUND.section}`}
    >
      <div className={`absolute inset-0 ${GROUND.grid}`} aria-hidden="true" />

      <div className="container-rail relative">
        <StepTrail steps={steps} active={active} reach={reach} onOpen={open} label={label} />

        <p role="status" className="sr-only">
          {`Step ${active + 1} of ${steps.length}. ${step.label}.`}
        </p>

        <m.div
          initial={false}
          animate={height === null ? {} : { height }}
          transition={transition}
          // The clip the height animation needs would also cut the focus ring
          // off any control sitting against the edge of the step, because a
          // field paints its ring four pixels outside its own box. The negative
          // margin and the padding cancel, so the content stays where it was
          // and the ring has somewhere to land.
          className="relative -mx-1 overflow-hidden px-1"
        >
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <m.div
              key={step.id}
              ref={holdPanel}
              custom={direction}
              variants={PANEL}
              initial="enter"
              animate="center"
              exit="exit"
              transition={transition}
            >
              <header className={`mb-12 border-b pb-8 ${GROUND.rule}`}>
                <p className="section-label mb-5 block text-accent">{step.eyebrow}</p>
                <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                  {/* The step's own title is the page's heading when the
                      configurator is the page, because there is nothing above
                      it to hold one. A page whose only headings are second
                      level reads to a screen reader, and to a crawler, as a
                      fragment of a page that is missing. */}
                  <Title
                    id={`${step.id}-title`}
                    tabIndex={-1}
                    className={`display-4 max-w-2xl font-semibold leading-[1.05] tracking-tightest [text-wrap:balance] ${GROUND.title}`}
                  >
                    {step.title}
                  </Title>
                  {step.meta && (
                    <div className="flex flex-shrink-0 items-center gap-4 self-start lg:self-auto">
                      {step.meta}
                    </div>
                  )}
                </div>
                {step.description && (
                  <p className={`mt-6 max-w-2xl text-[16px] leading-relaxed ${GROUND.body}`}>
                    {step.description}
                  </p>
                )}
              </header>
              {step.content}
            </m.div>
          </AnimatePresence>
        </m.div>

        {(previous || next) && (
          <div
            className={`mt-14 flex flex-col gap-4 border-t pt-8 sm:flex-row sm:items-center ${
              previous ? 'sm:justify-between' : 'sm:justify-end'
            } ${GROUND.rule}`}
          >
            {previous && (
              <button type="button" onClick={() => open(active - 1)} className="btn btn-secondary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to {previous.label}
              </button>
            )}
            {next && (
              <button
                type="button"
                onClick={() => open(active + 1)}
                disabled={!step.answered}
                className="btn btn-primary"
              >
                Continue to {next.label}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
