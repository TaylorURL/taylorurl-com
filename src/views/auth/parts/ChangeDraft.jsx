import { useState } from 'react'
import { COMPANY_PHONE } from '@constants/navigation/NavigationConstants'
import { smsLink } from '@utils/navigation/SMSLinkUtility'
import { ActionLink } from '@components/site/ActionLink'
import RegisterScene from './RegisterScene'

const EXAMPLE = 'Closed Monday. Back Tuesday at 7.'

/** Beside the sign-in form: a change to the site, written here and sent as a text. */
export default function ChangeDraft() {
  const [draft, setDraft] = useState('')

  return (
    <RegisterScene title="Need something changed? Text me.">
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
      <ActionLink kind="line" href={smsLink(draft)}>
        Text It to {COMPANY_PHONE}
      </ActionLink>
    </RegisterScene>
  )
}
