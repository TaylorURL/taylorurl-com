import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, ShieldCheck } from 'lucide-react'
import { supabase } from '@services/supabase/SupabaseService'
import { useSession } from '@hooks/sessions/useSession'
import { useMfa } from '@hooks/sessions/useMfa'
import { useToast } from '@hooks/chrome/useToast'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { isValidEmail } from '@utils/forms/ValidationUtility'
import { Area } from '../../../../components/console/Area'
import { Badge } from '../../../../components/console/Badge'
import { Board } from '../../../../components/console/Board'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { Metric } from '../../../../components/console/Metric'
import { Panel } from '../../../../components/console/Panel'
import { PanelBody } from '../../../../components/console/PanelBody'
import { PanelFoot } from '../../../../components/console/PanelFoot'
import { SkeletonBar } from '../../../../components/console/SkeletonBar'
import { ViewNav } from '../../../../components/console/ViewNav'
import { useViewKey } from '../../../../hooks/console/useViewKey'
import { useConsole } from '@hooks/console/useConsole'
import {
  BUTTON,
  CONTROL_H,
  FIELD,
  MONO_LABEL,
  QUIET,
} from '../../../../constants/console/ConsoleTokenConstants'
import { ZONE } from '@lib/utils/time/ZoneUtility.js'

// Supabase's minimum, checked here so the form fails before the server does.
const MIN_PASSWORD = 6

const DANGER = `${MONO_LABEL} ${CONTROL_H} inline-flex cursor-pointer touch-manipulation items-center justify-center rounded-[var(--console-radius-sm)] border border-[color:var(--danger-hairline)] px-3.5 text-[color:var(--danger-on-paper)] transition-colors duration-150 hover:bg-[color:var(--danger-wash)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40`
// Long lines and wide labels are hard to read, so text and fields cap their width inside the card.
const HINT = 'max-w-[34rem] text-[13px] leading-relaxed text-paper-soft'
const BODY = 'flex flex-col gap-4 px-5 py-4'

// Rows are as tall as their cards and no taller, so a button stays near its field. The 0 floor
// lets a card scroll inside itself on a short screen instead of being cut off.
const ROW = 'minmax(0,max-content)'
const HALVES = 'minmax(0,1fr) minmax(0,1fr)'
// The two-factor card holds a QR code beside its secret, so it gets the wider share; equal shares
// push the secret under the code at laptop width.
const SIGNIN_COLS = 'minmax(0,1fr) minmax(0,1fr) minmax(0,1.6fr)'

function TextField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  placeholder,
  invalid,
  measure = 'w-full max-w-[30rem]',
}) {
  // Red alone tells color-blind and screen-reader users nothing, so the error is also set on the input.
  const noteId = invalid ? `${id}-note` : undefined
  return (
    <div className={measure}>
      <label htmlFor={id} className={`${MONO_LABEL} text-paper-faint`}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={invalid ? 'true' : undefined}
        aria-describedby={noteId}
        onChange={event => onChange(event.target.value)}
        className={`${FIELD} mt-1.5`}
      />
      {invalid && (
        <p id={noteId} className="mt-1.5 text-[12px] text-[color:var(--danger-on-paper)]">
          {invalid}
        </p>
      )}
    </div>
  )
}

function Confirm({ prompt, label, onConfirm, onCancel, busy, held }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-[color:var(--danger-hairline)] bg-[color:var(--danger-wash)] px-5 py-3">
      <p className="max-w-[30rem] text-[13px] leading-relaxed text-[color:var(--danger-ink-on-wash)]">
        {prompt}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={DANGER} onClick={onConfirm} disabled={busy || held}>
          {label}
        </button>
        <button type="button" className={QUIET} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function at(stamp) {
  if (!stamp) return null
  const when = typeof stamp === 'number' ? new Date(stamp * 1000) : new Date(stamp)
  return Number.isNaN(when.getTime()) ? null : when
}

function moment(stamp) {
  const when = at(stamp)
  if (!when) return '—'
  return when.toLocaleString(undefined, {
    timeZone: ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function day(stamp) {
  const when = at(stamp)
  if (!when) return '—'
  return when.toLocaleDateString(undefined, { timeZone: ZONE, dateStyle: 'medium' })
}

function thisDevice() {
  if (typeof navigator === 'undefined') return '—'
  return navigator.userAgent
}

const SETTINGS_VIEWS = [
  { key: 'profile', label: 'Profile' },
  { key: 'signin', label: 'Sign-In' },
  { key: 'sessions', label: 'Sessions' },
  { key: 'close', label: 'Close Account' },
]

const ADMIN_VIEWS = [
  ...SETTINGS_VIEWS.slice(0, 3),
  { key: 'sending', label: 'Email Sending' },
  SETTINGS_VIEWS[3],
]

const SENDING = [
  { key: 'cold', label: 'Cold Emails' },
  { key: 'newBusiness', label: 'New Business Emails' },
]

// Each send job reads its switch before every run, so turning one off stops the next run.
function SendingPanel({ token }) {
  const toast = useToast()
  const [state, setState] = useState(null)
  const [saving, setSaving] = useState(null)

  useEffect(() => {
    if (!token) return undefined
    let live = true
    fetch('/api/outreach-admin', { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => {
        const payload = await response.json().catch(() => ({}))
        if (!live) return
        if (response.ok) setState(payload)
        else
          toast(
            faultFromResponse(response, payload, 'The sending switches could not be read.'),
            'error'
          )
      })
      .catch(
        () => live && toast('The outreach service did not answer. Try again shortly.', 'error')
      )
    return () => {
      live = false
    }
  }, [token, toast])

  const flip = useCallback(
    async key => {
      if (!token || !state) return
      setSaving(key)
      try {
        const response = await fetch('/api/outreach-admin', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ [key]: !state[key] }),
        })
        const payload = await response.json().catch(() => ({}))
        if (response.ok) setState(payload)
        else toast(faultFromResponse(response, payload, 'That switch was not saved.'), 'error')
      } catch {
        toast('The outreach service did not answer. Try again shortly.', 'error')
      } finally {
        setSaving(null)
      }
    },
    [state, toast, token]
  )

  return (
    <Panel title="Email Sending" area="sending">
      <PanelBody className="flex flex-col gap-1 py-2">
        {SENDING.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between gap-4 px-5 py-2.5">
            <span className="text-[13px] text-ink-paper">{label}</span>
            {state ? (
              <button
                type="button"
                role="switch"
                aria-checked={state[key] === true}
                aria-label={label}
                className="console-toggle"
                disabled={saving !== null}
                onClick={() => flip(key)}
              />
            ) : (
              <SkeletonBar className="w-8" />
            )}
          </div>
        ))}
      </PanelBody>
    </Panel>
  )
}

export default function SettingsView() {
  const { session, email, userId, signOut, signOutEverywhere } = useSession()
  const mfa = useMfa({ userId })
  const toast = useToast()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [nextEmail, setNextEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [enrolCode, setEnrolCode] = useState('')
  const [typedAddress, setTypedAddress] = useState('')
  const [asking, setAsking] = useState(null)
  const [busy, setBusy] = useState(false)

  const storedName = session?.user?.user_metadata?.full_name ?? ''
  useEffect(() => setName(storedName), [storedName])
  useEffect(() => setNextEmail(email ?? ''), [email])

  const enrolled = mfa.factors.length > 0

  const saveName = useCallback(async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      toast('Enter the name to show on the account.', 'error')
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ data: { full_name: trimmed } })
    // The account service's errors are written for logs, so faultMessage rewrites them; the fallback
    // names which change failed, since several panels fail with the same kind of toast.
    if (error) toast(faultMessage(error, 'Your name was not saved. Try again shortly.'), 'error')
    else {
      // The console's own reads join on the profiles row, so it must carry the new name too.
      if (userId) await supabase.from('profiles').update({ full_name: trimmed }).eq('id', userId)
      toast('Your name is saved.')
    }
    setBusy(false)
  }, [name, toast, userId])

  const saveEmail = useCallback(async () => {
    const address = nextEmail.trim()
    if (!isValidEmail(address)) {
      toast('Enter an email address in the form name@example.com.', 'error')
      return
    }
    if (address.toLowerCase() === (email ?? '').toLowerCase()) {
      toast('That is already the address on the account.', 'error')
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ email: address })
    if (error)
      toast(faultMessage(error, 'The email address was not changed. Try again shortly.'), 'error')
    else toast(`A confirmation link is on its way to ${address}.`)
    setBusy(false)
  }, [email, nextEmail, toast])

  const savePassword = useCallback(async () => {
    if (password.length < MIN_PASSWORD) {
      toast(`Use at least ${MIN_PASSWORD} characters for the password.`, 'error')
      return
    }
    if (password !== confirmPassword) {
      toast('The two passwords are different. Type the same one in both fields.', 'error')
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    if (error)
      toast(faultMessage(error, 'Your password was not changed. Try again shortly.'), 'error')
    else {
      setPassword('')
      setConfirmPassword('')
      toast('Your password is changed.')
    }
    setBusy(false)
  }, [confirmPassword, password, toast])

  const copyCodes = useCallback(async () => {
    if (!mfa.codes) return
    try {
      await navigator.clipboard.writeText(mfa.codes.join('\n'))
      toast('The codes are on your clipboard.')
    } catch {
      toast('This browser refused the clipboard. Select the codes and copy them by hand.', 'error')
    }
  }, [mfa.codes, toast])

  const endEverySession = useCallback(async () => {
    setBusy(true)
    const cause = await signOutEverywhere()
    setBusy(false)
    setAsking(null)
    if (cause) toast(cause, 'error')
    else navigate('/login', { replace: true })
  }, [navigate, signOutEverywhere, toast])

  const closeAccount = useCallback(async () => {
    const token = session?.access_token
    if (!token) return
    setBusy(true)
    try {
      const response = await fetch('/api/account-delete', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        toast(
          faultFromResponse(response, payload, 'The account was not deleted. Try again shortly.'),
          'error'
        )
        setBusy(false)
        return
      }
      await signOut()
      navigate('/', { replace: true })
    } catch {
      toast('The account service did not answer. Try again shortly.', 'error')
      setBusy(false)
    }
  }, [navigate, session, signOut, toast])

  const armed = typedAddress.trim().toLowerCase() === (email ?? '').toLowerCase() && Boolean(email)
  const { role } = useConsole()
  const views = role === 'admin' ? ADMIN_VIEWS : SETTINGS_VIEWS
  const [view, go] = useViewKey(views)

  return (
    <ConsolePage areas={['nav', 'board']} rows="auto minmax(0,1fr)">
      <Area area="nav">
        <ViewNav views={views} current={view} onPick={go} label="Account views" />
      </Area>

      {view === 'profile' ? (
        <Board area="board" areas={['profile account']} cols={HALVES} rows={ROW}>
          <Panel title="Profile" aside="The name shown on this account" area="profile">
            <PanelBody className={BODY}>
              <TextField
                id="settings-name"
                label="Display Name"
                value={name}
                onChange={setName}
                autoComplete="name"
              />
            </PanelBody>
            <PanelFoot>
              <button type="button" className={BUTTON} onClick={saveName} disabled={busy}>
                Save Name
              </button>
            </PanelFoot>
          </Panel>

          <Panel title="Account" area="account">
            <PanelBody>
              <dl>
                <Metric label="Email Address" value={email || '—'} />
                <Metric
                  label="Two-Factor Authentication"
                  value={
                    <Badge tone={enrolled ? 'good' : 'plain'}>{enrolled ? 'On' : 'Off'}</Badge>
                  }
                  loading={mfa.loading}
                />
                <Metric label="Member Since" value={day(session?.user?.created_at)} />
                <Metric label="Last Signed In" value={moment(session?.user?.last_sign_in_at)} />
              </dl>
            </PanelBody>
          </Panel>
        </Board>
      ) : null}

      {view === 'signin' ? (
        <Board area="board" areas={['email password twofactor']} cols={SIGNIN_COLS} rows={ROW}>
          <Panel title="Email Address" aside="The address this account signs in with" area="email">
            <PanelBody className={BODY}>
              <p className={HINT}>
                A change is confirmed from both addresses before it takes effect. Sign-in keeps
                working on the old one until then.
              </p>
              <TextField
                id="settings-email"
                label="Email Address"
                type="email"
                value={nextEmail}
                onChange={setNextEmail}
                autoComplete="email"
              />
            </PanelBody>
            <PanelFoot>
              <button type="button" className={BUTTON} onClick={saveEmail} disabled={busy}>
                Change Email
              </button>
            </PanelFoot>
          </Panel>

          <Panel title="Password" aside="What this account signs in with" area="password">
            <PanelBody className={BODY}>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-4">
                <TextField
                  id="settings-password"
                  label="New Password"
                  type="password"
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                />
                <TextField
                  id="settings-password-confirm"
                  label="Confirm Password"
                  type="password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  autoComplete="new-password"
                />
              </div>
            </PanelBody>
            <PanelFoot>
              <button type="button" className={BUTTON} onClick={savePassword} disabled={busy}>
                Change Password
              </button>
            </PanelFoot>
          </Panel>

          <Panel
            title="Two-Factor Authentication"
            aside={enrolled ? 'On' : 'Off'}
            busy={mfa.busy}
            loading={mfa.loading}
            area="twofactor"
          >
            <PanelBody className={BODY}>
              {mfa.error && (
                <p className="text-[13px] text-[color:var(--danger-on-paper)]" role="status">
                  {mfa.error}
                </p>
              )}

              {mfa.codes && (
                <div className="border-hair-paper-strong max-w-[34rem] rounded-[var(--console-radius-sm)] border px-4 py-4">
                  <p className={`${MONO_LABEL} text-paper-faint`}>Recovery Codes</p>
                  <p className={`${HINT} mt-2`}>
                    Each of these signs in once if the authenticator is out of reach. Keep them
                    somewhere other than the phone the codes protect. They are shown here and
                    nowhere else.
                  </p>
                  <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-[13px] text-ink-paper">
                    {mfa.codes.map(code => (
                      <li key={code} className="tabular-nums tracking-[0.08em]">
                        {code}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {mfa.enrolment ? (
                <>
                  <p className={HINT}>
                    Scan this with an authenticator app, then type the six-digit code it shows to
                    finish turning two-factor authentication on.
                  </p>
                  <div className="flex max-w-[34rem] flex-wrap items-start gap-5">
                    <img
                      src={mfa.enrolment.qr}
                      alt="QR code carrying the two-factor secret"
                      width="180"
                      height="180"
                      className="console-qr border-hair-paper-strong rounded-[var(--console-radius-sm)] border p-2"
                    />
                    <div className="min-w-[9rem] flex-1">
                      <p className={`${MONO_LABEL} text-paper-faint`}>Secret</p>
                      <p className="mt-1.5 break-all font-mono text-[13px] tracking-[0.08em] text-ink-paper">
                        {mfa.enrolment.secret}
                      </p>
                      <p className={`${HINT} mt-2`}>
                        Type this into the app by hand where a camera is not an option.
                      </p>
                      <div className="mt-3">
                        <TextField
                          id="settings-enrol-code"
                          label="Authentication Code"
                          value={enrolCode}
                          onChange={setEnrolCode}
                          autoComplete="one-time-code"
                          placeholder="000000"
                          measure="w-full max-w-[10rem]"
                        />
                      </div>
                    </div>
                  </div>
                </>
              ) : mfa.loading ? (
                <p className={HINT}>
                  <SkeletonBar className="w-full max-w-[34rem]" />
                </p>
              ) : enrolled ? (
                <p className={`${HINT} flex items-start gap-2`}>
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    Signing in asks for a code from the authenticator app after the password.
                  </span>
                </p>
              ) : (
                <p className={HINT}>
                  A code from an authenticator app, asked for after the password, so a stolen
                  password is not enough on its own. Ten single-use recovery codes come with it.
                </p>
              )}
            </PanelBody>

            {mfa.loading ? null : mfa.codes ? (
              <PanelFoot>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={QUIET} onClick={copyCodes}>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Copy Codes
                  </button>
                  <button type="button" className={BUTTON} onClick={mfa.dismissCodes}>
                    I Saved These
                  </button>
                </div>
              </PanelFoot>
            ) : mfa.enrolment ? (
              <PanelFoot>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={BUTTON}
                    disabled={mfa.busy || !enrolCode.trim()}
                    onClick={() =>
                      mfa.confirm(enrolCode).then(ok => {
                        if (!ok) return
                        setEnrolCode('')
                        toast('Two-factor authentication is on.')
                      })
                    }
                  >
                    Turn On
                  </button>
                  <button
                    type="button"
                    className={QUIET}
                    disabled={mfa.busy}
                    onClick={() => {
                      setEnrolCode('')
                      mfa.cancel()
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </PanelFoot>
            ) : enrolled ? (
              asking === 'mfa' ? (
                <Confirm
                  prompt="Removing the factor leaves the password as the only thing guarding this account, and the recovery codes stop working."
                  label="Remove It"
                  busy={mfa.busy}
                  onCancel={() => setAsking(null)}
                  onConfirm={() =>
                    mfa.remove(mfa.factors[0].id).then(ok => {
                      setAsking(null)
                      if (ok) toast('Two-factor authentication is off.')
                    })
                  }
                />
              ) : (
                <PanelFoot>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={QUIET}
                      disabled={mfa.busy}
                      onClick={() =>
                        mfa.regenerate().then(ok => {
                          if (ok) toast('A new set of recovery codes is ready.')
                        })
                      }
                    >
                      New Recovery Codes
                    </button>
                    <button
                      type="button"
                      className={DANGER}
                      disabled={mfa.busy}
                      onClick={() => setAsking('mfa')}
                    >
                      Remove
                    </button>
                  </div>
                </PanelFoot>
              )
            ) : (
              <PanelFoot>
                <button type="button" className={BUTTON} onClick={mfa.begin} disabled={mfa.busy}>
                  Turn On
                </button>
              </PanelFoot>
            )}
          </Panel>
        </Board>
      ) : null}

      {view === 'sessions' ? (
        <Board area="board" areas={['device everywhere']} cols={HALVES} rows={ROW}>
          <Panel title="This Session" aside="Signed in on this device" area="device">
            <PanelBody>
              <dl>
                <Metric label="Signed In" value={moment(session?.user?.last_sign_in_at)} />
                <Metric label="Expires" value={moment(session?.expires_at)} />
              </dl>
              <div className="border-hair-paper border-t px-5 py-4">
                <p className={`${MONO_LABEL} text-paper-faint`}>This Device</p>
                <p className="mt-1.5 break-words text-[13px] text-paper-soft">{thisDevice()}</p>
              </div>
            </PanelBody>
          </Panel>

          <Panel
            title="All Sessions"
            aside="Every device signed in as this account"
            area="everywhere"
          >
            <PanelBody className={BODY}>
              <p className={HINT}>
                Signing out everywhere ends every session this account holds, on every device,
                including this one.
              </p>
            </PanelBody>
            {asking === 'sessions' ? (
              <Confirm
                prompt="Every device signed in as this account is signed out, and each one has to sign in again."
                label="Sign Out Everywhere"
                busy={busy}
                onCancel={() => setAsking(null)}
                onConfirm={endEverySession}
              />
            ) : (
              <PanelFoot>
                <button
                  type="button"
                  className={DANGER}
                  onClick={() => setAsking('sessions')}
                  disabled={busy}
                >
                  Sign Out Everywhere
                </button>
              </PanelFoot>
            )}
          </Panel>
        </Board>
      ) : null}

      {view === 'sending' ? (
        <Board area="board" areas={['sending']} cols={HALVES} rows={ROW}>
          <SendingPanel token={session?.access_token ?? null} />
        </Board>
      ) : null}

      {view === 'close' ? (
        <Board area="board" areas={['close']} rows={ROW}>
          <Panel title="Delete Account" aside="Permanent" area="close">
            <PanelBody className={BODY}>
              <p className={HINT}>
                Deleting the account removes the sign-in, the name on it, its two-factor factor, and
                its access to every site. The sites themselves and their figures stay. Nothing here
                can be undone.
              </p>
              {asking === 'delete' && (
                <>
                  <p className={HINT}>
                    Type <span className="font-mono text-ink-paper">{email}</span> below to confirm.
                  </p>
                  <TextField
                    id="settings-delete-confirm"
                    label="Email Address"
                    value={typedAddress}
                    onChange={setTypedAddress}
                    autoComplete="off"
                  />
                </>
              )}
            </PanelBody>
            {asking === 'delete' ? (
              <Confirm
                prompt="This closes the account and cannot be reversed."
                label="Delete Account"
                busy={busy}
                held={!armed}
                onCancel={() => {
                  setAsking(null)
                  setTypedAddress('')
                }}
                onConfirm={closeAccount}
              />
            ) : (
              <PanelFoot>
                <button
                  type="button"
                  className={DANGER}
                  onClick={() => setAsking('delete')}
                  disabled={busy}
                >
                  Delete Account
                </button>
              </PanelFoot>
            )}
          </Panel>
        </Board>
      ) : null}
    </ConsolePage>
  )
}
