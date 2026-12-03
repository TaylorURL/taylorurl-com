import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { useToast } from '@hooks/chrome/useToast'
import { supabase } from '@services/supabase/SupabaseService'
import { faultMessage } from '@utils/errors/FaultUtility'
import AuthShell, { Field } from './parts/AuthShell'
import { AUTH_NOTE } from '../../constants/auth/AuthStyleConstants'

const STATUS_ID = 'reset-status'
// Supabase's minimum, checked here so the visitor learns it before submitting.
const MIN_PASSWORD = 6
const HANDOVER_MS = 1400

/**
 * Turn the recovery link's credentials into a session. The client has detectSessionInUrl
 * off, so this reads the query code or fragment tokens itself.
 * @returns {Promise<boolean>} whether a session now stands
 */
async function adoptRecovery() {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const accessToken = fragment.get('access_token')
  const refreshToken = fragment.get('refresh_token')
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    })
    return !error
  }

  const code = new URLSearchParams(window.location.search).get('code')
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    return !error
  }

  // On reload the link is spent but the session is already held.
  const { data } = await supabase.auth.getSession()
  return Boolean(data.session)
}

export default function ResetPasswordView() {
  const [stage, setStage] = useState('reading')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()
  const toast = useToast()

  useEffect(() => {
    let cancelled = false
    adoptRecovery().then(ok => {
      if (cancelled) return
      setStage(ok ? 'ready' : 'expired')
      // Strip credentials from the address bar so a copied link or shared screen doesn't leak them.
      if (ok) window.history.replaceState({}, '', '/reset-password')
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (stage !== 'done') return undefined
    const timer = window.setTimeout(() => navigate('/console', { replace: true }), HANDOVER_MS)
    return () => window.clearTimeout(timer)
  }, [stage, navigate])

  const submit = async () => {
    if (password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for the password.`)
      return
    }
    if (password !== confirm) {
      setError('The two passwords are different. Type the same one in both fields.')
      return
    }
    setBusy(true)
    setError(null)
    const { error: cause } = await supabase.auth.updateUser({ password })
    setBusy(false)
    // This error is about the link or account, not a field, so it goes in the corner.

    if (cause) {
      toast(faultMessage(cause, 'That password could not be saved. Try again.'), 'error')
      return
    }
    setStage('done')
  }

  const head = (
    <SEO
      title="Set a New Password"
      description="Set a new password on your TaylorURL console account from the link sent to your address."
      path="/reset-password"
      noIndex
    />
  )

  if (stage === 'reading') {
    return (
      <>
        {head}
        <AuthShell
          framed
          title="Set a new password."
          blurb="Checking the link."
          busy
          submitLabel="Set Password"
          busyLabel="Checking"
          onSubmit={() => {}}
        >
          <p className={AUTH_NOTE} role="status">
            Reading the link from your email.
          </p>
        </AuthShell>
      </>
    )
  }

  if (stage === 'expired') {
    return (
      <>
        {head}
        <AuthShell
          framed
          title="Set a new password."
          blurb="This link has expired or has already been used."
          busy={false}
          submitLabel="Request a New Link"
          busyLabel="Opening"
          onSubmit={() => navigate('/forgot-password')}
          alternative={{ to: '/login', lead: 'Know your password?', label: 'Sign In' }}
        >
          <p className={AUTH_NOTE} role="status">
            A reset link works once and expires an hour after it is sent. Ask for another and use
            the newest email.
          </p>
        </AuthShell>
      </>
    )
  }

  return (
    <>
      {head}
      <AuthShell
        framed
        title="Set a new password."
        blurb="Choose the password you will sign in with."
        statusId={STATUS_ID}
        error={error}
        busy={busy || stage === 'done'}
        submitLabel="Set Password"
        busyLabel={stage === 'done' ? 'Opening the Console' : 'Saving'}
        onSubmit={submit}
        alternative={{ to: '/login', lead: 'Know your password?', label: 'Sign In' }}
      >
        {stage === 'done' && (
          <p className={AUTH_NOTE} role="status">
            Your password is set. The console opens next.
          </p>
        )}
        <Field
          id="reset-password"
          label="New password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          autoFocus
          invalid={Boolean(error)}
          describedBy={STATUS_ID}
        />
        <Field
          id="reset-confirm"
          label="Confirm password"
          type="password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          invalid={Boolean(error)}
          describedBy={STATUS_ID}
        />
      </AuthShell>
    </>
  )
}
