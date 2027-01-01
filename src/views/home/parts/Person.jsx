import { ABOUT } from '@constants/pages/AboutConstants'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { Message } from '@components/site/Message'
import { Question } from '@components/site/Question'
import { retryable } from '@services/loading/RetryImageService'

export default function Person() {
  return (
    <Band className="tu-person">
      <Question>Who am I talking to?</Question>
      <img
        src="/images/trenton-taylor-photo-1440.webp"
        srcSet="/images/trenton-taylor-photo-720.webp 720w, /images/trenton-taylor-photo-1440.webp 1440w"
        sizes="(min-width: 900px) 60vw, 100vw"
        alt={ABOUT.photo.alt}
        width="1440"
        height="786"
        loading="lazy"
        decoding="async"
        {...retryable()}
      />
      <div className="tu-person-words">
        <Message from="me" size="large">
          {ABOUT.hero.description}
        </Message>
        <p>That’s me on the right, with my wife, Whitney.</p>
        <ActionLink to="/about" kind="text">
          More about me
        </ActionLink>
      </div>
    </Band>
  )
}
