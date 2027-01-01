import { BrandLogo } from '@components/marks/BrandLogo'
import { Link, useNavigate } from 'react-router-dom'
import { portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'
import { LOWEST_MOBILE_SPEED } from '@constants/home/BoardConstants'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { ClientBand } from '@components/site/ClientBand'
import { Fields } from '@components/site/Fields'
import { Question } from '@components/site/Question'
import { sourcesOf } from '@utils/portfolio/CaptureUtility'
import { placeOf, studyHref, tradeOf } from '@utils/portfolio/WorkUtility'
import { retryable } from '@services/loading/RetryImageService'

const FIRST = 'southeastarbor.com'

// `wide` is what a big screen shows; a phone always gets the phone capture, at its real size.
const SHOWN = [
  { host: 'faded-barbershop.com', wide: 'phone' },
  { host: 'impressivaprinting.com', wide: 'desktop', sizes: '73vw' },
  { host: 'dickinsonbayoufleeting.com', wide: 'desktop', sizes: '58vw' },
  { host: 'setxfootball.org', wide: 'desktop', sizes: '38vw' },
]

const whatAndWhere = project => [tradeOf(project), placeOf(project)].filter(Boolean).join(', ')

function Capture({ project, wide, sizes }) {
  return (
    <picture>
      {wide === 'desktop' && (
        <source
          media="(min-width: 760px)"
          srcSet={sourcesOf(project) ?? portfolioPreviewSrc(project, 'desktop')}
          sizes={sizes}
          width="1200"
          height="750"
        />
      )}
      <img
        src={portfolioPreviewSrc(project, 'phone')}
        alt={`The ${project.name} website`}
        width="375"
        height="812"
        loading="lazy"
        decoding="async"
        className="tu-shot"
        {...retryable()}
      />
    </picture>
  )
}

/** Hands the address to the speed check, which fills it in and waits to be started. */
function SpeedAsk() {
  const navigate = useNavigate()
  const go = event => {
    event.preventDefault()
    const site = new FormData(event.currentTarget).get('site').trim()
    navigate(site ? `/speed-check?site=${encodeURIComponent(site)}` : '/speed-check')
  }
  return (
    <Fields as="form" className="tu-speed" action="/speed-check" onSubmit={go}>
      <label htmlFor="home-site">Your web address</label>
      <input
        id="home-site"
        name="site"
        type="text"
        inputMode="url"
        autoComplete="url"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="yourbusiness.com"
      />
      <button type="submit" className="tu-act is-fill">
        Test my site
      </button>
    </Fields>
  )
}

export default function Work() {
  const first = clientSite(FIRST)
  return (
    <>
      <ClientBand project={first} className="tu-first">
        <Answer as="h2">{first.name}</Answer>
        <p>{whatAndWhere(first)}</p>
        <ActionLink to={studyHref(first)} kind="fill">
          See the work
        </ActionLink>
      </ClientBand>
      <Band ground="pale" className="tu-work">
        <Question>Who else have you built for?</Question>
        <ul className="tu-wall">
          {SHOWN.map(({ host, wide, sizes }) => {
            const project = clientSite(host)
            return (
              <li key={host} data-wide={wide}>
                <Link to={studyHref(project)}>
                  <Capture project={project} wide={wide} sizes={sizes} />
                  <span className="tu-caption">
                    <b>{project.name}</b>
                    {whatAndWhere(project)}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
        <ActionLink to="/portfolio" kind="text">
          See all the work
        </ActionLink>
        <div className="tu-score">
          <Answer as="h3" size="large">
            {LOWEST_MOBILE_SPEED
              ? `Every one scores ${LOWEST_MOBILE_SPEED} or better.`
              : 'How fast is yours on a phone?'}
          </Answer>
          <div>
            <p className="tu-brand">
              <BrandLogo name="google" />
              {LOWEST_MOBILE_SPEED
                ? 'That’s out of 100, on Google’s phone speed test. See what yours gets.'
                : 'Google’s phone speed test scores a site out of 100. See what yours gets.'}
            </p>
            <SpeedAsk />
          </div>
        </div>
      </Band>
    </>
  )
}
