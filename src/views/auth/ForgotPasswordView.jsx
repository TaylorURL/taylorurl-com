import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Seo from '@components/seo/SEO'
import { useToast } from '@hooks/chrome/useToast'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'
import { isValidEmail } from '@utils/forms/ValidationUtility'
import AuthShell, { Field } from './parts/AuthShell'
import { AUTH_NOTE } from '../../constants/auth/AuthStyleConstants'

const STATUS_ID = 'forgot-status'

// What the page says once the form has been sent, whoever it was sent for. The
// address either has an account or it does not, and the difference is not this
// page's to hand out: a form that answers differently for the two is a way to
// find out which addresses are registered.
const SENT_NOTE =
  'If that address has an account, a link to set a new password is on its way. The link works once and expires in an hour. If nothing arrives in a few minutes, check your spam folder, then send it again.'

export default function ForgotPassword() {
  // The address, where whatever sent somebody here already knows it. A buyer
  // arriving from the screen after a payment has one job on this page and has
  // just typed that address into Stripe; asking for it again is asking them to
  // remember which of their addresses the card was used with, and getting it
  // wrong sends the link nowhere and says nothing about why.
  const [query] = useSearchParams()
  const [email, setEmail] = useState(() => (query.get('email') || '').trim())
  const [busy, setBusy] = useState(false)
  // The shape of the address, which is the only thing on this page that is
  // about the box it is written under.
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
    // Whether the address has an account is not something this can fail on -
    // the service answers a registered address and an unregistered one the same
    // way, which is what keeps the note below true for both and keeps the form
    // from being a way to test addresses. So what is left to fail is the
    // sending, and the note going up anyway sends somebody to wait at an inbox
    // nothing is on its way to.
    if (cause) {
      toast(faultMessage(cause, 'That link could not be sent. Try again in a moment.'), 'error')
      return
    }
    setSent(true)
  }

  return (
    <>
      <Seo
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
