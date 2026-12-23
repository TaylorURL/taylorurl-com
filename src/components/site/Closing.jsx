import { useState } from 'react'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  START_LINK,
} from '@constants/navigation/NavigationConstants'
import { ActionLink } from './ActionLink'
import { Band } from './Band'
import { CallLink } from './CallLink'

const SMS = COMPANY_PHONE_HREF.replace('tel:', 'sms:')

/** The end of a page: the visitor's own message, already written, and the ways to send it. */
export function Closing({ text }) {
  const [typed, setTyped] = useState(null)
  const draft = typed ?? text

  return (
    <Band ground="blue" className="tu-closing" id="text-me">
      <h2>Your turn. Text me.</h2>
      <label htmlFor="text-me-draft" className="sr-only">
        Your message
      </label>
      <textarea
        id="text-me-draft"
        rows={2}
        value={draft}
        onChange={event => setTyped(event.target.value)}
      />
      {/* A touch screen gets the text first, in site.css: the price form is quicker at a desk. */}
      <div className="tu-closing-acts">
        <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
        <ActionLink kind="line" href={`${SMS}?&body=${encodeURIComponent(draft)}`}>
          Text it to {COMPANY_PHONE}
        </ActionLink>
        <CallLink place="cta">Or call me</CallLink>
      </div>
    </Band>
  )
}
