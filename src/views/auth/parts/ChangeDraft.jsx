import { useState } from 'react'
import { COMPANY_PHONE, COMPANY_PHONE_HREF } from '@constants/navigation/NavigationConstants'
import { ActionLink } from '@components/site/ActionLink'
import Shop from './Shop'

const SMS = COMPANY_PHONE_HREF.replace('tel:', 'sms:')
const EXAMPLE = 'Closed Monday. Back Tuesday at 7.'

/** Beside the sign-in form: write a change, see it on the site, text it. */
export default function ChangeDraft() {
  const [draft, setDraft] = useState('')

  return (
    <>
      <div className="tu-draft-talk">
        <h2>Need something changed? Text me.</h2>
        <label htmlFor="change-draft" className="sr-only">
          Your change
        </label>
        <textarea
          id="change-draft"
          rows={2}
          value={draft}
          placeholder={EXAMPLE}
          onChange={event => setDraft(event.target.value)}
        />
        <ActionLink href={`${SMS}?&body=${encodeURIComponent(draft)}`}>
          Text It to {COMPANY_PHONE}
        </ActionLink>
      </div>
      <div className="tu-draft-site" aria-hidden="true">
        <p className="tu-draft-address">yourbusiness.com</p>
        <Shop>
          <p className={draft.length > 60 ? 'is-long' : undefined}>{draft.trim() || EXAMPLE}</p>
        </Shop>
      </div>
    </>
  )
}
