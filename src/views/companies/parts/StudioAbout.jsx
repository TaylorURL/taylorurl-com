import { ABOUT } from '@constants/pages/AboutConstants'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { BIO_NAME, BIO_TEXT } from '@lib/utils/mail/BioUtility.js'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { MoreLink } from '@components/site/MoreLink'
import { PhoneLink } from '@components/site/PhoneLink'
import { retryable } from '@services/loading/RetryImageService'
import './StudioAbout.css'

// The name is the heading, so the introduction under it leaves the name out.
const LEAD = ABOUT.hero.description.replace(`I am ${BIO_NAME}, `, 'I’m ')

/** The widths saved in `public/images`. */
const PHOTO = [360, 720, 1440]
  .map(width => `/images/trenton-taylor-photo-${width}.webp ${width}w`)
  .join(', ')

export default function StudioAbout() {
  return (
    <>
      <Band ground="pale" className="tu-me-top">
        <div>
          <h1 className="tu-h1">I’m {BIO_NAME}.</h1>
          <p className="tu-lead">{LEAD}</p>
          <div className="tu-acts">
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <PhoneLink place="intro" />
          </div>
        </div>
        <figure>
          <img
            src="/images/trenton-taylor-photo-720.webp"
            srcSet={PHOTO}
            sizes="(min-width: 900px) 640px, calc(100vw - 40px)"
            alt={ABOUT.photo.alt}
            width="1440"
            height="786"
            loading="eager"
            decoding="async"
            fetchPriority="high"
            {...retryable()}
          />
          <figcaption>{ABOUT.photo.caption}</figcaption>
        </figure>
      </Band>

      <Band className="tu-me">
        <section>
          <h2 className="tu-h2">How I got into this</h2>
          <p className="tu-me-story">{BIO_TEXT}</p>
        </section>
        <section>
          <h2 className="tu-h2">{ABOUT.story.heading}</h2>
          <div>
            {ABOUT.story.paragraphs.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
        <section>
          <h2 className="tu-h2">{ABOUT.place.label}</h2>
          <div>
            <p>{ABOUT.place.body}</p>
            <p>{ABOUT.speed}</p>
            <MoreLink to="/portfolio">See the Sites</MoreLink>
          </div>
        </section>
      </Band>

      <Closing text="Hi Trenton. Can I tell you about my business?" />
    </>
  )
}
