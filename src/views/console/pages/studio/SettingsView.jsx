import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
import { ViewNav } from '../../../../components/console/ViewNav'
import { useViewKey } from '../../../../hooks/console/useViewKey'
import { BUTTON, MONO_LABEL } from '../../../../constants/console/ConsoleTokenConstants'
import { BODY, DANGER, HINT } from '../../../../constants/console/SettingsTokenConstants'
import { SettingsConfirm } from '../../parts/SettingsConfirm'
import { SettingsTextField } from '../../parts/SettingsTextField'
import { SettingsTwoFactor } from '../../parts/SettingsTwoFactor'
import { ZONE } from '@lib/utils/time/ZoneUtility.js'

// Supabase's minimum, checked here so the form fails before the server does.
const MIN_PASSWORD = 6

// Rows are as tall as their cards and no taller, so a button stays near its field. The 0 floor
// lets a card scroll inside itself on a short screen instead of being cut off.
const ROW = 'minmax(0,max-content)'
const HALVES = 'minmax(0,1fr) minmax(0,1fr)'
// The two-factor card holds a QR code beside its secret, so it gets the wider share; equal shares
// push the secret under the code at laptop width.
const SIGNIN_COLS = 'minmax(0,1fr) minmax(0,1fr) minmax(0,1.6fr)'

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
  const [view, go] = useViewKey(SETTINGS_VIEWS)

  return (
    <ConsolePage areas={['nav', 'board']} rows="auto minmax(0,1fr)">
      <Area area="nav">
        <ViewNav views={SETTINGS_VIEWS} current={view} onPick={go} label="Account views" />
      </Area>

      {view === 'profile' ? (
        <Board area="board" areas={['profile account']} cols={HALVES} rows={ROW}>
          <Panel title="Profile" aside="The name shown on this account" area="profile">
            <PanelBody className={BODY}>
              <SettingsTextField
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
              <SettingsTextField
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
                <SettingsTextField
                  id="settings-password"
                  label="New Password"
                  type="password"
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                />
                <SettingsTextField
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

          <SettingsTwoFactor
            mfa={mfa}
            enrolled={enrolled}
            enrolCode={enrolCode}
            setEnrolCode={setEnrolCode}
            asking={asking}
            setAsking={setAsking}
            copyCodes={copyCodes}
            toast={toast}
          />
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
              <SettingsConfirm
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
                  <SettingsTextField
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
              <SettingsConfirm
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
