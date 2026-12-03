import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { useToast } from '@hooks/chrome/useToast'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'
import { isValidEmail } from '@utils/forms/ValidationUtility'
import AuthShell, { Field } from './parts/AuthShell'
import { AUTH_NOTE } from '../../constants/auth/AuthStyleConstants'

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
  const [sent, setSent] = useState(false)
  const toast = useToast()

  const submit = async () => {
    const address = email.trim()
    if (!isValidEmail(address)) {
      setError('Enter an email address in the form name@example.com.')
      return
    }
    setBusy(true)
    setError(null)
    const { error: cause } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setBusy(false)
    // Only a failed send can error here; showing the note anyway would leave the visitor waiting on an email that isn't coming.

    if (cause) {
      toast(faultMessage(cause, 'That link could not be sent. Try again in a moment.'), 'error')
      return
    }
    setSent(true)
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
        framed
        title="Reset your password."
        blurb="A link to set a password goes to the address on your account."
        statusId={STATUS_ID}
        error={error}
        busy={busy}
        submitLabel={sent ? 'Send Again' : 'Send a Reset Link'}
        busyLabel="Sending"
        onSubmit={submit}
        alternative={{ to: '/login', label: 'Back to Sign In' }}
      >
        {sent && (
          <p className={AUTH_NOTE} role="status">
            {SENT_NOTE}
          </p>
        )}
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
