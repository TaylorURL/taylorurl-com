import { Band } from '@components/site/Band'
import { MoreLink } from '@components/site/MoreLink'
import { retryable } from '@services/loading/RetryImageService'

const STEPS = [
  ['Day 1', 'We talk for half an hour.'],
  ['Day 2 to 3', 'You get a plan and both prices.'],
  ['Week 1 to 3', 'I write it, design it and build it.'],
  ['Week 3 to 4', 'You check it, and it goes live.'],
]

export default function Person() {
  return (
    <Band className="tu-you-deal">
      <img
        src="/images/trenton-taylor-portrait-440.webp"
        alt="Trenton Taylor"
        width="440"
        height="440"
        loading="lazy"
        decoding="async"
        {...retryable()}
      />
      <div>
        <h2 className="tu-h2">You deal with me.</h2>
        <p>
          I’m Trenton Taylor. I answer the phone, I build the site, and when your prices change you
          text me and it’s live the same day.
        </p>
        <MoreLink to="/about">More About Me</MoreLink>
      </div>
      <ol>
        {STEPS.map(([when, what]) => (
          <li key={when}>
            <b>{when}</b>
            {what}
          </li>
        ))}
      </ol>
    </Band>
  )
}
