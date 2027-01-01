import { ABOUT } from '@constants/pages/AboutConstants'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { ALL_SERVICES } from '@constants/pages/ServiceConstants'
import { BIO_NAME, BIO_TEXT } from '@lib/utils/mail/BioUtility.js'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { MoreLink } from '@components/site/MoreLink'
import { PhoneLink } from '@components/site/PhoneLink'
import { RuledList } from '@components/site/RuledList'
import { retryable } from '@services/loading/RetryImageService'
import './StudioAbout.css'

const HELP = ABOUT.help?.items.map(({ slug, title, detail }) => ({
  title,
  detail,
  to: ALL_SERVICES.find(service => service.slug === slug).path,
}))

/** The widths saved in `public/images`. */
const PHOTO = [360, 720, 1440]
  .map(width => `/images/trenton-taylor-photo-${width}.webp ${width}w`)
  .join(', ')

export default function StudioAbout() {
  return (
    <>
      <Band ground="pale" className="tu-me-top">
        <h1 className="tu-h1">{ABOUT.hero.title}</h1>
        <p className="tu-lead">{ABOUT.hero.description}</p>
        <div className="tu-acts">
          <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
          <PhoneLink place="intro" />
        </div>
      </Band>

      <Band className="tu-me-help">
        <h2 className="tu-h2">{ABOUT.help.heading}</h2>
        <RuledList items={HELP} />
      </Band>

      <Band ground="pale" className="tu-me">
        <section>
          <h2 className="tu-h2">{ABOUT.terms.heading}</h2>
          <div>
            {ABOUT.terms.paragraphs.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
        <section>
          <h2 className="tu-h2">{ABOUT.proof.heading}</h2>
          <div>
            <p>{ABOUT.proof.body}</p>
            <MoreLink to="/portfolio">See the Sites</MoreLink>
          </div>
        </section>
        <section>
          <h2 className="tu-h2">{ABOUT.place.heading}</h2>
          <div>
            <p>{ABOUT.place.body}</p>
          </div>
        </section>
      </Band>

      <Band className="tu-me-person">
        <div>
          <h2 className="tu-h2">{ABOUT.person.heading}</h2>
          <p>
            I’m {BIO_NAME}. {BIO_TEXT}
          </p>
        </div>
        <img
          src="/images/trenton-taylor-photo-720.webp"
          srcSet={PHOTO}
          sizes="(min-width: 900px) 520px, calc(100vw - 40px)"
          alt={ABOUT.person.photoAlt}
          width="1440"
          height="786"
          loading="lazy"
          decoding="async"
          {...retryable()}
        />
      </Band>

      <Closing text="Hi Trenton. Can I tell you about my business?" />
    </>
  )
}
