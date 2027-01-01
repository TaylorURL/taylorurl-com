import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { changePassword } from '@services/sessions/AccountService'
import { adoptRecovery } from '@services/sessions/PasswordRecoveryService'
import { faultMessage } from '@utils/errors/FaultUtility'
import AuthShell, { Field, Note } from './parts/AuthShell'
import Envelope from './parts/Envelope'
import Lock from './parts/Lock'

const STATUS_ID = 'reset-status'
// Supabase's minimum, checked here so the visitor learns it before submitting.
const MIN_PASSWORD = 6
const HANDOVER_MS = 1400

export default function ResetPasswordView() {
  const [stage, setStage] = useState('reading')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [fault, setFault] = useState(null)
  const navigate = useNavigate()

  const reading = useRef(0)
  const read = useCallback(() => {
    reading.current += 1
    const mine = reading.current
    setStage('reading')
    adoptRecovery().then(found => {
      if (reading.current !== mine) return
      setStage(found)
      // Strip credentials from the address bar so a copied link or shared screen doesn't leak them.
      if (found === 'ready') window.history.replaceState({}, '', '/reset-password')
    })
  }, [])

  useEffect(() => {
    read()
    return () => {
      reading.current += 1
    }
  }, [read])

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
    setFault(null)
    const cause = await changePassword(password)
    setBusy(false)
    // This error is about the link or account, not a field.
    if (cause) {
      setFault(faultMessage(cause, 'That password could not be saved. Try again.'))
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
          title="Set a new password."
          blurb="Checking the link."
          busy
          submitLabel="Set Password"
          busyLabel="Checking"
          onSubmit={() => {}}
          ground="pale"
          scene={<Lock need={MIN_PASSWORD} typed={0} />}
        >
          <Note>Reading the link from your email.</Note>
        </AuthShell>
      </>
    )
  }

  if (stage === 'unreachable') {
    return (
      <>
        {head}
        <AuthShell
          title="Set a new password."
          blurb="The link could not be checked."
          busy={false}
          submitLabel="Try Again"
          busyLabel="Checking"
          onSubmit={read}
          alternative={{ to: '/login', lead: 'Know your password?', label: 'Sign In' }}
          ground="pale"
          scene={<Lock need={MIN_PASSWORD} typed={0} />}
        >
          <Note>The account service did not answer. Check your connection, then try again.</Note>
        </AuthShell>
      </>
    )
  }

  if (stage === 'expired') {
    return (
      <>
        {head}
        <AuthShell
          title="Set a new password."
          blurb="This link has expired or has already been used."
          busy={false}
          submitLabel="Request a New Link"
          busyLabel="Opening"
          onSubmit={() => navigate('/forgot-password')}
          alternative={{ to: '/login', lead: 'Know your password?', label: 'Sign In' }}
          ground="navy"
          scene={<Envelope state="spent" />}
        >
          <Note>
            A reset link works once and expires an hour after it is sent. Ask for another and use
            the newest email.
          </Note>
        </AuthShell>
      </>
    )
  }

  return (
    <>
      {head}
      <AuthShell
        title="Set a new password."
        blurb="Choose the password you will sign in with."
        statusId={STATUS_ID}
        error={error}
        fault={fault}
        busy={busy || stage === 'done'}
        submitLabel="Set Password"
        busyLabel={stage === 'done' ? 'Opening the Console' : 'Saving'}
        onSubmit={submit}
        alternative={{ to: '/login', lead: 'Know your password?', label: 'Sign In' }}
        ground="pale"
        scene={
          <Lock
            need={MIN_PASSWORD}
            typed={password.length}
            shut={password.length >= MIN_PASSWORD && password === confirm}
          />
        }
      >
        {stage === 'done' && <Note>Your password is set. The console opens next.</Note>}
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
