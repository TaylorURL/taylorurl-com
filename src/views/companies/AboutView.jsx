import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
import { Closing } from '@components/site/Closing'
import { Message } from '@components/site/Message'
import { Question } from '@components/site/Question'
import SEO from '@components/seo/SEO'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { ABOUT } from '@constants/pages/AboutConstants'
import { BIO_NAME, BIO_TEXT, BIO_TITLE } from '@lib/utils/mail/BioUtility.js'
import { retryable } from '@services/loading/RetryImageService'
import './About.css'

// The first three sentences are the story; the last says what the work is now.
const STORY = BIO_TEXT.split(/(?<=\.) /)
const NOW = STORY.splice(3).join(' ')

// The name is the heading, so the introduction under it leaves the name out.
const LEAD = ABOUT.hero.description.replace(`I am ${BIO_NAME}, `, 'I’m ')

/** The widths saved in `public/images`. */
const PHOTO = [360, 720, 1440]
  .map(width => `/images/trenton-taylor-photo-${width}.webp ${width}w`)
  .join(', ')

// Shared by both sites; each site's copy comes from `@constants/pages/AboutConstants`.

export default function AboutView() {
  return (
    <>
      <SEO
        title={ABOUT.seo.title}
        description={ABOUT.seo.description}
        path="/about"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            url: `${SITE_URL}/about`,
            mainEntity: { '@id': BUSINESS_ID },
            about: {
              '@type': 'Person',
              '@id': `${SITE_URL}/#trenton`,
              name: 'Trenton Taylor',
              jobTitle: BIO_TITLE,
              worksFor: { '@id': BUSINESS_ID },
              url: `${SITE_URL}/about`,
            },
          },
        ]}
      />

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
