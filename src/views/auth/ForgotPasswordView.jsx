import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'
import { isValidEmail } from '@utils/forms/ValidationUtility'
import AuthShell, { Field, Note } from './parts/AuthShell'
import Envelope from './parts/Envelope'

const STATUS_ID = 'forgot-status'

// Same note for every address, so the form can't be used to find out who has an account.
const SENT_NOTE =
  'If that address has an account, a link to set a new password is on its way. The link works once and expires in an hour. If nothing arrives in a few minutes, check your spam folder, then send it again.'

export default function ForgotPasswordView() {
  // Prefilled after a payment, so the buyer doesn't have to recall which address they gave Stripe.
  const [query] = useSearchParams()
  const [email, setEmail] = useState(() => (query.get('email') || '').trim())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [fault, setFault] = useState(null)
  // The address the last link went to, which the field can move on from.
  const [sentTo, setSentTo] = useState(null)
  // The prerendered page has no address on its envelope, and the first render must match it.
  const [adopted, setAdopted] = useState(false)
  useEffect(() => setAdopted(true), [])

  const submit = async () => {
    const address = email.trim()
    if (!isValidEmail(address)) {
      setError('Enter an email address in the form name@example.com.')
      return
    }
    setBusy(true)
    setError(null)
    setFault(null)
    const { error: cause } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setBusy(false)
    // Only a failed send can error here; showing the note anyway would leave the visitor waiting on an email that isn't coming.
    if (cause) {
      setFault(faultMessage(cause, 'That link could not be sent. Try again in a moment.'))
      return
    }
    setSentTo(address)
  }

  return (
    <>
      <SEO
        title="Reset Your Password"
        description="Ask for a link to set a new password on your TaylorURL console account."
        path="/forgot-password"
        noIndex
      />
      <AuthShell
        title="Reset your password."
        blurb="A link to set a password goes to the address on your account."
        statusId={STATUS_ID}
        error={error}
        fault={fault}
        busy={busy}
        submitLabel={sentTo ? 'Send Again' : 'Send a Reset Link'}
        busyLabel="Sending"
        onSubmit={submit}
        alternative={{ to: '/login', label: 'Back to Sign In' }}
        ground="navy"
        scene={
          <Envelope
            address={sentTo || (adopted && email.trim()) || 'you@yourbusiness.com'}
            state={sentTo ? 'sent' : 'ready'}
          >
            {sentTo
              ? 'Check your inbox, then your spam folder.'
              : 'The link works once and expires in an hour.'}
          </Envelope>
        }
      >
        {sentTo && <Note>{SENT_NOTE}</Note>}
        <Field
          id="forgot-email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="username"
          autoFocus={!email}
          invalid={Boolean(error)}
          describedBy={STATUS_ID}
        />
      </AuthShell>
    </>
  )
}
