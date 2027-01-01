import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
import { Closing } from '@components/site/Closing'
import { Message } from '@components/site/Message'
import { Question } from '@components/site/Question'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { ABOUT } from '@constants/pages/AboutConstants'
import { BIO_NAME, BIO_TEXT } from '@lib/utils/mail/BioUtility.js'
import { retryable } from '@services/loading/RetryImageService'
import './SecondSiteAbout.css'

// The first three sentences are the story; the last says what the work is now.
const STORY = BIO_TEXT.split(/(?<=\.) /)
const NOW = STORY.splice(3).join(' ')

// The name is the heading, so the introduction under it leaves the name out.
const LEAD = ABOUT.hero.description.replace(`I am ${BIO_NAME}, `, 'I’m ')

/** The widths saved in `public/images`. */
const PHOTO = [360, 720, 1440]
  .map(width => `/images/trenton-taylor-photo-${width}.webp ${width}w`)
  .join(', ')

export default function SecondSiteAbout() {
  return (
    <>
      <Band ground="navy" className="tu-about-top">
        <img
          src="/images/trenton-taylor-photo-720.webp"
          srcSet={PHOTO}
          sizes="(min-width: 900px) 92vw, 137vw"
          alt={ABOUT.photo.alt}
          width="1440"
          height="786"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          {...retryable()}
        />
        <Message as="h1" from="me" className="tu-about-name">
          I’m {BIO_NAME}.
        </Message>
        <div className="tu-about-lead">
          <p>{LEAD}</p>
          <div className="tu-acts">
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <CallLink place="intro" />
          </div>
        </div>
        <p className="tu-about-caption">{ABOUT.photo.caption}</p>
      </Band>

      <Band>
        <Question>How did you get into this?</Question>
        <div className="tu-about-texts">
          {STORY.map(sentence => (
            <Message key={sentence} from="me">
              {sentence}
            </Message>
          ))}
        </div>
        <Answer>{NOW}</Answer>
      </Band>

      <Band ground="pale" className="tu-about-why">
        <Answer as="h2">{ABOUT.story.heading}</Answer>
        <div>
          {ABOUT.story.paragraphs.map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Band>

      <Band className="tu-about-place">
        <h2>{ABOUT.place.label}</h2>
        <div>
          <p>{ABOUT.place.body}</p>
          {ABOUT.speed && (
            <p>
              {ABOUT.speed} <Link to="/portfolio">See the sites</Link>
            </p>
          )}
        </div>
      </Band>

      <Closing text="Hi Trenton. Can I tell you about my business?" />
    </>
  )
}
