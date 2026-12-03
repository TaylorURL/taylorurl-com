import { useState } from 'react'
import { Gauge } from 'lucide-react'
import CheckProgress from '@components/conversion/CheckProgress'
import CheckScope from '@components/conversion/CheckScope'
import { CallToAction } from '@components/kit/CallToAction'
import { Section } from '@components/kit/Section'
import { StatPanel } from '@components/kit/StatPanel'
import { BUTTONS, CARD, TYPE } from '@constants/kit/KitStyleConstants'
import SEO from '@components/seo/SEO'
import { breadcrumbSchema } from '@constants/seo/SEOConstants'
import { useToast } from '@hooks/chrome/useToast'
import {
  STAGES,
  runSpeedCheck,
  speedCheckErrorMessage,
  stageIndex,
} from '@services/leads/SpeedCheckService'
import { isValidEmail } from '@utils/forms/ValidationUtility'
import { FIELD_FAULT, FIELD_LABEL } from '@constants/themes/GroundConstants'
import { BANDS, RUN_FAULT } from '../../utils/tools/BandUtility'
import { useElapsed } from '../../hooks/tools/useElapsed'
import { PageSpeedRing } from './parts/PageSpeedRing'
import { ToolHero } from './parts/ToolHero'

// The endpoint reads the same modules the rest of the site uses, so a score here matches a score quoted anywhere else.
const STAGE_LABELS = STAGES.map(stage => stage.label)

const WAIT_NOTE =
  'Google loads the page on its own hardware, which takes most of a minute. Leave this open.'

const FIELDS = { site: 'speed-check-site', email: 'speed-check-email' }

/** What is wrong with one field, or nothing. */
function faultIn(field, values) {
  if (field === 'site' && !values.site.trim()) return 'Enter a web address.'
  if (field === 'email' && !values.email.trim()) return 'Enter an email address.'
  if (field === 'email' && !isValidEmail(values.email.trim())) {
    return 'That does not look like an email address.'
  }
  return null
}

// Every class is written out: the stylesheet is built by scanning this file and never sees names built at runtime.
const STRIP_COLUMNS = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-3 sm:grid-cols-6',
  7: 'grid-cols-4 sm:grid-cols-7',
  8: 'grid-cols-4 sm:grid-cols-8',
  9: 'grid-cols-5 sm:grid-cols-9',
  10: 'grid-cols-5 sm:grid-cols-10',
  11: 'grid-cols-6 sm:grid-cols-11',
  12: 'grid-cols-6 sm:grid-cols-12',
}

// Usable frames are described by the moment the strip was marked at, since the two marks name different things.
const SHOWS = {
  blank: 'nothing on the screen yet',
  painting: 'the page partly drawn',
  painted: 'the page on the screen',
  usable: {
    largest_contentful_paint: 'the main content showing',
    speed_index: 'most of the page drawn',
  },
}

// The frames are one load on Google's fast connection; the timings are Google's estimate for a phone. The note says which is which.
const STRIP_NOTE =
  "Google's test recorded the screen as your page loaded over Google's own fast connection."

const MARK_NOTES = {
  largest_contentful_paint: 'The marked frame is the first with the main content showing.',
  speed_index: 'The marked frame is the first with most of the page drawn.',
}

const PHONE_NOTE =
  'On a mid-range phone over a slower mobile connection, Google expects that to take'

/** What one frame shows, said for somebody who cannot see it. */
function frameAlt(frame, mark) {
  const shows = frame.phase === 'usable' ? SHOWS.usable[mark] : SHOWS[frame.phase]
  return `At ${frame.time}, ${shows || SHOWS.painted}`
}

// The marked frame gets a blue fill, not a colour on the picture, so the strip adds no second verdict.
// Times under frames are hidden from screen readers because the alt text already says them.
function Filmstrip({ strip, host }) {
  const count = strip.frames.length
  // On a phone's two rows an odd count leaves a gap, so the last frame spans it.
  const short = count > 5 && count % 2 === 1
  const helper = 'speed-check-filmstrip-note'
  const note = [STRIP_NOTE]
  if (MARK_NOTES[strip.mark]) {
    note.push(MARK_NOTES[strip.mark])
    if (strip.phoneAt) note.push(`${PHONE_NOTE} ${strip.phoneAt}.`)
  }

  return (
    <div className={`${CARD} p-5 sm:p-7`}>
      <h3 className={TYPE.h3}>What Google&rsquo;s test showed, frame by frame</h3>
      <ol
        className={`mt-5 grid gap-2 ${STRIP_COLUMNS[count] ?? STRIP_COLUMNS[12]}`}
        aria-label={`The test load of ${host}, frame by frame`}
        aria-describedby={helper}
      >
        {strip.frames.map((frame, index) => (
          <li
            key={frame.at}
            className={`rounded-[10px] p-1.5 ${
              frame.marked ? 'bg-[rgba(59,107,255,0.22)]' : 'bg-[var(--card-hi)]'
            } ${short && index === count - 1 ? 'col-span-2 sm:col-span-1' : ''}`}
          >
            <img
              src={frame.src}
              alt={frameAlt(frame, strip.mark)}
              width={strip.width ?? undefined}
              height={strip.height ?? undefined}
              loading="lazy"
              decoding="async"
              className={`mx-auto block h-auto rounded-[6px] ${
                short && index === count - 1 ? 'w-1/2 sm:w-full' : 'w-full'
              }`}
              style={
                strip.width && strip.height
                  ? { aspectRatio: `${strip.width} / ${strip.height}` }
                  : undefined
              }
            />
            <p
              aria-hidden="true"
              className={`mt-1.5 text-center text-[12px] tabular-nums ${
                frame.marked ? 'font-semibold text-[color:var(--link)]' : 'text-ink-mute'
              }`}
            >
              {frame.time}
            </p>
          </li>
        ))}
      </ol>
      <p id={helper} className={`${TYPE.small} mt-4`}>
        {note.join(' ')}
      </p>
    </div>
  )
}

/** Label and figure rows in a card: no rule between them, just the space. */
function Rows({ title, rows }) {
  return (
    <div className={`${CARD} p-6 sm:p-7`}>
      <h3 className={TYPE.h3}>{title}</h3>
      <dl className="mt-4 space-y-1">
        {rows.map(row => (
          <div key={row.label} className="flex items-baseline justify-between gap-6 py-2">
            <dt className="text-[15px] leading-snug text-ink-soft">{row.label}</dt>
            <dd
              className={`shrink-0 text-[15px] font-medium tabular-nums ${row.ink || 'text-ink'}`}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// Only the headline score is coloured; a second band colour would read as a second verdict.
function Reading({ reading }) {
  const tone = BANDS[reading.band] ?? BANDS.plain

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className={`${CARD} p-6 sm:p-8`}>
          <p className={TYPE.label}>Mobile performance</p>
          <p className="mt-1.5 break-all text-[17px] font-medium text-ink">{reading.host}</p>

          <div className="mt-7 flex items-center gap-5">
            <PageSpeedRing score={reading.score} stroke={tone.stroke} size={84} width={6} />
            <div>
              <span
                className={`block text-[52px] font-semibold tabular-nums leading-none tracking-[-0.03em] ${tone.ink}`}
              >
                {reading.score === null ? '—' : reading.score}
              </span>
              <span className={`mt-2 block text-[15px] font-medium ${tone.ink}`}>{tone.label}</span>
            </div>
          </div>

          <p className={`${TYPE.body} mt-6`}>{reading.verdict}</p>

          <p className={`${TYPE.small} mt-5`}>
            {reading.verify.lead}{' '}
            <a
              className="text-[color:var(--link)] underline underline-offset-[3px] hover:text-ink"
              href={reading.verify.href}
            >
              {reading.verify.link}
            </a>
            . {reading.verify.tail}
          </p>
        </div>

        {reading.shot && (
          <figure className={`${CARD} p-5 sm:p-6`}>
            <figcaption className={TYPE.h3}>The page as it loaded</figcaption>
            <img
              src={reading.shot}
              alt={`The home page at ${reading.host}`}
              width="800"
              height="750"
              loading="lazy"
              className="mt-4 block h-auto w-full rounded-[10px] bg-[var(--card-hi)]"
              style={{ aspectRatio: '800 / 750' }}
            />
          </figure>
        )}
      </div>

      <div>
        <h3 className={`${TYPE.h3} mb-4 mt-10`}>The same report, in full</h3>
        <StatPanel
          items={reading.categories.map(category => ({
            label: category.label,
            value: category.value === null ? '—' : String(category.value),
          }))}
        />
        <p className={`${TYPE.small} mt-3`}>
          Anything under {reading.goodFloor} sits below the band Google calls good.
        </p>
      </div>

      {reading.filmstrip && <Filmstrip strip={reading.filmstrip} host={reading.host} />}

      {(reading.metrics.length > 0 ||
        reading.opportunities.length > 0 ||
        reading.short.length > 0) && (
        <div className="grid gap-5 lg:grid-cols-2">
          {reading.metrics.length > 0 && (
            <Rows
              title="What the score is built from"
              rows={reading.metrics.map(metric => ({
                label: metric.label,
                value: metric.display,
              }))}
            />
          )}
          {(reading.opportunities.length > 0 || reading.short.length > 0) && (
            <div className="space-y-5">
              {reading.opportunities.length > 0 && (
                <Rows
                  title="The largest savings named"
                  rows={reading.opportunities.map(entry => ({
                    label: entry.title,
                    value: `${entry.savings}s`,
                    ink: 'text-[color:var(--link)]',
                  }))}
                />
              )}
              {reading.short.length > 0 && (
                <Rows
                  title="Also short of good"
                  rows={reading.short.map(entry => ({ label: entry.label, value: entry.value }))}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function SpeedCheckView() {
  const toast = useToast()
  const [values, setValues] = useState({ site: '', email: '' })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [stage, setStage] = useState(STAGES[0].id)
  const [reading, setReading] = useState(null)
  const [fault, setFault] = useState(null)

  const running = status === 'reading'

  const { elapsed, restart } = useElapsed(running)

  const change = field => event => {
    const next = { ...values, [field]: event.target.value }
    setValues(next)
    if (errors[field] && !faultIn(field, next)) {
      setErrors(current => {
        const rest = { ...current }
        delete rest[field]
        return rest
      })
    }
  }

  const blur = field => () => {
    const said = faultIn(field, values)
    setErrors(current => (said ? { ...current, [field]: said } : current))
  }

  const run = async event => {
    event.preventDefault()
    if (running) return

    const found = {}
    for (const field of ['site', 'email']) {
      const said = faultIn(field, values)
      if (said) found[field] = said
    }
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(FIELDS[first])?.focus()
      return
    }

    setStatus('reading')
    setFault(null)
    setReading(null)
    setStage(STAGES[0].id)
    restart()

    try {
      const answered = await runSpeedCheck(values, { onStage: setStage })
      setReading(answered)
      setStatus('done')
    } catch (cause) {
      // Shown twice: the toast for whoever is watching, the line under the button for whoever looked away during the minute-long wait.
      const said = speedCheckErrorMessage(cause)
      setFault(said)
      toast(said, 'error')
      setStatus('idle')
    }
  }

  return (
    <div>
      <SEO
        title="Free Mobile Website Speed Check"
        description="Measure how your website loads on a phone. Google's own mobile PageSpeed reading, the band the score lands in, and a picture of the page as it loaded."
        path="/speed-check"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Speed Check', path: '/speed-check' },
          ]),
        ]}
      />

      <ToolHero
        title="How your site loads on a phone."
        lead="Google measures the page on its own hardware and scores it out of a hundred."
        narrow
      >
        <div className={`${CARD} p-6 sm:p-8`}>
          <form onSubmit={run} className="space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor={FIELDS.site} className={FIELD_LABEL}>
                  Web address
                </label>
                <input
                  id={FIELDS.site}
                  name="site"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  value={values.site}
                  onChange={change('site')}
                  onBlur={blur('site')}
                  disabled={running}
                  aria-invalid={errors.site ? true : undefined}
                  aria-describedby={errors.site ? `${FIELDS.site}-error` : undefined}
                  className="field disabled:[--field-ring:transparent]"
                  placeholder="yourbusiness.com"
                />
                {errors.site && (
                  <p id={`${FIELDS.site}-error`} className={FIELD_FAULT} role="alert">
                    {errors.site}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor={FIELDS.email} className={FIELD_LABEL}>
                  Email address
                </label>
                <input
                  id={FIELDS.email}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={values.email}
                  onChange={change('email')}
                  onBlur={blur('email')}
                  disabled={running}
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={errors.email ? `${FIELDS.email}-error` : `${FIELDS.email}-note`}
                  className="field disabled:[--field-ring:transparent]"
                  placeholder="you@yourbusiness.com"
                />
                {/* The only note on the form, because it is a promise about the visitor's data. */}
                {errors.email ? (
                  <p id={`${FIELDS.email}-error`} className={FIELD_FAULT} role="alert">
                    {errors.email}
                  </p>
                ) : (
                  <p id={`${FIELDS.email}-note`} className="mt-2 text-[14px] text-ink-mute">
                    The reading appears on this page. I keep the address with it so a reply can
                    reach you, and it joins no mailing list.
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={running}
              className={`${BUTTONS.primary} w-full disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto`}
            >
              <Gauge className="h-4 w-4" aria-hidden="true" />
              {running ? 'Checking…' : 'Run the Check'}
            </button>

            {fault && <p className={RUN_FAULT}>{fault}</p>}
          </form>
        </div>

        {running ? (
          <CheckProgress
            address={values.site.trim()}
            elapsed={elapsed}
            stages={STAGE_LABELS}
            at={stageIndex(stage)}
            note={WAIT_NOTE}
          />
        ) : (
          !reading && (
            <CheckScope
              title="What gets measured"
              items={[
                'How the page performs on a throttled phone, scored out of a hundred.',
                'Accessibility, build quality, and search readiness from the same report.',
                'The five timings the performance score is built from.',
                'What the screen showed at each step of the load.',
                'What the page looked like when it finished loading.',
              ]}
              note="This measures speed. Rankings and competitor data are not part of it."
            />
          )
        )}
      </ToolHero>

      {reading && (
        <Section label="The reading" className="!pt-0">
          <Reading reading={reading} />
        </Section>
      )}

      <CallToAction title="The number tells you where to start." />
    </div>
  )
}
