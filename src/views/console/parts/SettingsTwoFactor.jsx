import { Copy, ShieldCheck } from 'lucide-react'
import { Panel } from '../../../components/console/Panel'
import { SkeletonBar } from '../../../components/console/SkeletonBar'
import { SettingsConfirm } from './SettingsConfirm'
import { SettingsTextField } from './SettingsTextField'

/** The two-factor card. The typed code and the open question belong to the page, so they outlive a switch of view. */
export function SettingsTwoFactor({
  mfa,
  enrolled,
  enrolCode,
  setEnrolCode,
  asking,
  setAsking,
  copyCodes,
  toast,
}) {
  return (
    <Panel
      title="Two-Factor Authentication"
      aside={enrolled ? 'On' : 'Off'}
      busy={mfa.busy}
      loading={mfa.loading}
    >
      <div className="console-form">
        {mfa.error && (
          <p className="console-trouble" role="status">
            {mfa.error}
          </p>
        )}

        {mfa.codes && (
          <div className="rounded-[20px] bg-[color:var(--console-white)] p-5">
            <p className="console-label">Recovery Codes</p>
            <p className="console-hint mt-2">
              Each of these signs in once if the authenticator is out of reach. Keep them somewhere
              other than the phone the codes protect. They are shown here and nowhere else.
            </p>
            <ul className="console-code mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
              {mfa.codes.map(code => (
                <li key={code} className="tracking-[0.06em]">
                  {code}
                </li>
              ))}
            </ul>
          </div>
        )}

        {mfa.enrolment ? (
          <>
            <p className="console-hint">
              Scan this with an authenticator app, then type the six-digit code it shows to finish
              turning two-factor authentication on.
            </p>
            <div className="flex flex-wrap items-start gap-5">
              <img
                src={mfa.enrolment.qr}
                alt="QR code carrying the two-factor secret"
                width="180"
                height="180"
                className="console-qr"
              />
              <div className="min-w-[9rem] flex-1">
                <p className="console-label">Secret</p>
                <p className="console-code mt-1.5 break-all tracking-[0.06em]">
                  {mfa.enrolment.secret}
                </p>
                <p className="console-hint mt-2">
                  Type this into the app by hand where a camera is not an option.
                </p>
                <div className="mt-3">
                  <SettingsTextField
                    id="settings-enrol-code"
                    label="Authentication Code"
                    value={enrolCode}
                    onChange={setEnrolCode}
                    autoComplete="one-time-code"
                    placeholder="000000"
                    measure="w-full max-w-[14rem]"
                  />
                </div>
              </div>
            </div>
          </>
        ) : mfa.loading ? (
          <p className="console-hint">
            <SkeletonBar className="w-full max-w-[34rem]" />
          </p>
        ) : enrolled ? (
          <p className="console-hint flex items-start gap-2">
            <ShieldCheck className="h-6 w-6 flex-shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span>Signing in asks for a code from the authenticator app after the password.</span>
          </p>
        ) : (
          <p className="console-hint">
            A code from an authenticator app, asked for after the password, so a stolen password is
            not enough on its own. Ten single-use recovery codes come with it.
          </p>
        )}
      </div>

      {mfa.loading ? null : mfa.codes ? (
        <div className="console-actions">
          <button type="button" className="console-quiet" onClick={copyCodes}>
            <Copy className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
            Copy Codes
          </button>
          <button type="button" className="console-button" onClick={mfa.dismissCodes}>
            I Saved These
          </button>
        </div>
      ) : mfa.enrolment ? (
        <div className="console-actions">
          <button
            type="button"
            className="console-button"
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
            className="console-quiet"
            disabled={mfa.busy}
            onClick={() => {
              setEnrolCode('')
              mfa.cancel()
            }}
          >
            Cancel
          </button>
        </div>
      ) : enrolled ? (
        asking === 'mfa' ? (
          <SettingsConfirm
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
          <div className="console-actions">
            <button
              type="button"
              className="console-quiet"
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
              className="console-danger"
              disabled={mfa.busy}
              onClick={() => setAsking('mfa')}
            >
              Remove
            </button>
          </div>
        )
      ) : (
        <div className="console-actions">
          <button type="button" className="console-button" onClick={mfa.begin} disabled={mfa.busy}>
            Turn On
          </button>
        </div>
      )}
    </Panel>
  )
}
