import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import ConsoleShell from '@components/accounts/ConsoleShell'
import SEO from '@components/seo/SEO'
import Waiting from '@components/app-shell/Waiting'
import { useDeferredWait } from '@hooks/chrome/useDeferredWait'
import { useToast } from '@hooks/chrome/useToast'
import { useSession } from '@hooks/sessions/useSession'
import AuthShell, { Field } from './parts/AuthShell'
import { AUTH_ASIDE, AUTH_LINK, AUTH_QUIET } from '../../constants/auth/AuthStyleConstants'
import { nextScreen } from '../../utils/auth/AuthScreenUtility'

export default function LoginView() {
  const {
    session,
    checking,
    busy,
    error,
    mfaPending,
    signIn,
    signOut,
    verifyMfa,
    redeemRecovery,
    clearError,
  } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const toast = useToast()
  const location = useLocation()
  const drawn = useRef(false)

  // Sign-in errors aren't tied to one field, so they're read from the session in one place, not at each call.
  // Clearing stops the same error showing twice when the screen changes.
  useEffect(() => {
    if (!error) return
    toast(error, 'error')
    clearError()
  }, [error, toast, clearError])

  const next = location.state?.from || '/console'

  const leaving = !checking && session && !mfaPending
  // `mfaPending` still holds the answer from before the account changed.
  const settling = checking && Boolean(session)
  const wait = useDeferredWait(settling && !drawn.current)

  // Frozen once sign-in is done, or the fade-out shows a different screen.
  const screen = useRef('password')
  screen.current = nextScreen(screen.current, {
    leaving,
    waiting: wait.blocked,
    pending: mfaPending,
  })
  // Keep the form up while the account settles; a placeholder would blank the page between steps.
  if (screen.current !== 'wait') drawn.current = true
  const working = busy || settling

  // Redirect during render, not in an effect: an effect paints once more and the form flashes on the way out.
  const exit = leaving ? <Navigate to={next} replace /> : null

  // A stored session hasn't picked a screen yet; wait instead of flashing a form at someone already signed in.

  if (screen.current === 'wait') {
    return (
      <>
        {exit}
        <SEO
          title="Sign In"
          description="Sign in to the TaylorURL console."
          path="/login"
          noIndex
        />
        <ConsoleShell>
          <Waiting visible={wait.visible} label="Checking session" />
        </ConsoleShell>
      </>
    )
  }

  if (screen.current === 'code') {
    return (
      <>
        {exit}
        <SEO
          title="Two-Factor Authentication"
          description="Confirm the code from your authenticator app to open the TaylorURL console for your site."
          path="/login"
          noIndex
        />
        <AuthShell
          title="Two-factor authentication."
          blurb={
            recovery
              ? 'Enter one of the recovery codes saved when two-factor authentication was switched on.'
              : 'Enter the six-digit code from your authenticator app.'
          }
          formName="two-factor"
          autoComplete="off"
          busy={working}
          submitLabel="Verify"
          busyLabel="Checking"
          onSubmit={() => {
            const typed = code.trim()
            if (!typed) return
            const done = recovery ? redeemRecovery(typed) : verifyMfa(typed)
            done.then(ok => {
              if (ok) setCode('')
            })
          }}
        >
          <Field
            id="login-code"
            label={recovery ? 'Recovery code' : 'Authentication code'}
            type="text"
            value={code}
            onChange={setCode}
            autoComplete="one-time-code"
            autoFocus
          />
          <p className={AUTH_ASIDE}>
            <button
              type="button"
              className={AUTH_LINK}
              onClick={() => {
                setRecovery(open => !open)
                setCode('')
                clearError()
              }}
            >
              {recovery ? 'Use Authenticator Code' : 'Use Recovery Code'}
            </button>
            <button type="button" className={AUTH_QUIET} onClick={signOut}>
              Cancel
            </button>
          </p>
        </AuthShell>
      </>
    )
  }

  return (
    <>
      {exit}
      <SEO
        title="Sign In"
        description="Sign in to the TaylorURL console for your site."
        path="/login"
        noIndex
      />
      <AuthShell
        title="Sign in."
        blurb="See the traffic figures for your site."
        formName="sign-in"
        busy={working}
        submitLabel="Sign In"
        busyLabel="Signing In"
        onSubmit={() => signIn(email.trim(), password)}
      >
        <Field
          id="login-email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="username"
          autoFocus
        />
        <div>
          <Field
            id="login-password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
          <p className={AUTH_ASIDE}>
            <Link to="/forgot-password" className={AUTH_LINK}>
              Forgot Password
            </Link>
          </p>
        </div>
      </AuthShell>
    </>
  )
}
