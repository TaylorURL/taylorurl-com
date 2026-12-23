import { useState } from 'react'
import CheckProgress from '@components/conversion/CheckProgress'
import CheckScope from '@components/conversion/CheckScope'
import SEO from '@components/seo/SEO'
import { Answer } from '@components/site/Answer'
import { BrandLogo } from '@components/marks/BrandLogo'
import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { Opening } from '@components/site/Opening'
import { CLIENT_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { breadcrumbSchema } from '@constants/seo/SEOConstants'
import { useToast } from '@hooks/chrome/useToast'
import {
  STAGES,
  runSpeedCheck,
  speedCheckErrorMessage,
  stageIndex,
} from '@services/leads/SpeedCheckService'
import { isValidEmail } from '@utils/forms/ValidationUtility'
import { useElapsed } from '../../hooks/tools/useElapsed'
import { useHandedOver } from '../../hooks/tools/useHandedOver'
import { ScoreScale } from './parts/ScoreScale'
import { SpeedReport, SpeedScore } from './parts/SpeedReading'
import './tools.css'

// The endpoint reads the same modules the rest of the site uses, so a score here matches a score quoted anywhere else.
const STAGE_LABELS = STAGES.map(stage => stage.label)

const WAIT_NOTE =
  'Google loads the page on its own hardware, which takes most of a minute. Leave this open.'

const FIELDS = { site: 'speed-check-site', email: 'speed-check-email' }

const LOWEST = /*#__PURE__*/ Math.min(...CLIENT_PROJECTS.map(project => project.pagespeed.mobile))

const SHOWN = ['southeast-arbor-care', 'faded-barber-shop', 'dylan-jordan-real-estate']
  .map(slug => CLIENT_PROJECTS.find(project => project.slug === slug))
  .filter(Boolean)

/** What is wrong with one field, or nothing. */
function faultIn(field, values) {
  if (field === 'site' && !values.site.trim()) return 'Enter a web address.'
  if (field === 'email' && !values.email.trim()) return 'Enter an email address.'
  if (field === 'email' && !isValidEmail(values.email.trim())) {
    return 'That does not look like an email address.'
  }
  return null
}

export default function SpeedCheckView() {
  const toast = useToast()
  const handed = useHandedOver('site')
  const [typed, setTyped] = useState({ site: null, email: '' })
  const values = { site: typed.site ?? handed, email: typed.email }
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [stage, setStage] = useState(STAGES[0].id)
  const [reading, setReading] = useState(null)
  const [fault, setFault] = useState(null)

  const running = status === 'reading'

  const { elapsed, restart } = useElapsed(running)

  const change = field => event => {
    const next = { ...values, [field]: event.target.value }
    setTyped(next)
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
    window.scrollTo({ top: 0, behavior: 'instant' })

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

  const again = () => {
    setReading(null)
    setStatus('idle')
    requestAnimationFrame(() => document.getElementById(FIELDS.site)?.select())
  }

  const form = (
    <Fields as="form" className="tu-speed-form" onSubmit={run} noValidate>
      <div className="tu-speed-site">
        <label htmlFor={FIELDS.site}>Web address</label>
        <input
          id={FIELDS.site}
          name="site"
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          value={values.site}
          onChange={change('site')}
          onBlur={blur('site')}
          aria-invalid={errors.site ? true : undefined}
          aria-describedby={errors.site ? `${FIELDS.site}-error` : undefined}
          placeholder="yourbusiness.com"
        />
        {errors.site && (
          <p id={`${FIELDS.site}-error`} className="tu-error" role="alert">
            {errors.site}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={FIELDS.email}>Email address</label>
        <input
          id={FIELDS.email}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={values.email}
          onChange={change('email')}
          onBlur={blur('email')}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? `${FIELDS.email}-error` : `${FIELDS.email}-note`}
          placeholder="you@yourbusiness.com"
        />
        {/* The only note on the form, because it is a promise about the visitor's data. */}
        {errors.email ? (
          <p id={`${FIELDS.email}-error`} className="tu-error" role="alert">
            {errors.email}
          </p>
        ) : (
          <p id={`${FIELDS.email}-note`} className="tu-hint">
            The reading appears on this page. I keep the address with it so a reply can reach you,
            and it joins no mailing list.
          </p>
        )}
      </div>

      <div className="tu-speed-run">
        <button type="submit" className="tu-act is-fill">
          Run the Check
        </button>
        {fault && <p className="tu-error">{fault}</p>}
      </div>
    </Fields>
  )

  return (
    <div className="tu-tool">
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

      <Opening
        className={`tu-speed-top ${status === 'idle' ? '' : 'is-working'}`.trim()}
        title="How your site loads on a phone."
        lead={
          status === 'idle' && (
            <span className="tu-brand">
              <BrandLogo name="google" tile />
              <span>
                Google measures the page on its own hardware and scores it out of a hundred.
              </span>
            </span>
          )
        }
      >
        {status === 'idle' && form}
        {running && (
          <CheckProgress
            address={values.site.trim()}
            elapsed={elapsed}
            stages={STAGE_LABELS}
            at={stageIndex(stage)}
            note={WAIT_NOTE}
          />
        )}
        {reading && <SpeedScore reading={reading} onAgain={again} />}
      </Opening>

      {reading ? (
        <SpeedReport reading={reading} />
      ) : (
        <>
          <Band ground="navy" className="tu-speed-bands">
            <Answer as="h2">
              Google calls 90 and up good. Every client site I built scores {LOWEST} or better.
            </Answer>
            <ScoreScale score={LOWEST} />
            <ul>
              {SHOWN.map(project => (
                <li key={project.slug}>
                  <ClientShot project={project} shape="phone" />
                  <p>
                    <b>{project.pagespeed.mobile}</b> {project.name}
                  </p>
                </li>
              ))}
            </ul>
          </Band>
          <Band ground="pale">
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
          </Band>
        </>
      )}

      <Closing
        text={
          typeof reading?.score === 'number'
            ? `My site scored ${reading.score} on a phone. What would you fix first?`
            : 'My site is slow on a phone. Can you look at it?'
        }
      />
    </div>
  )
}
