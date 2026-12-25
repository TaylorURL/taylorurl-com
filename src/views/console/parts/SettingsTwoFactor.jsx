import { Copy, ShieldCheck } from 'lucide-react'
import { Panel } from '../../../components/console/Panel'
import { PanelBody } from '../../../components/console/PanelBody'
import { PanelFoot } from '../../../components/console/PanelFoot'
import { SkeletonBar } from '../../../components/console/SkeletonBar'
import { BUTTON, MONO_LABEL, QUIET } from '../../../constants/console/ConsoleTokenConstants'
import { BODY, DANGER, HINT } from '../../../constants/console/SettingsTokenConstants'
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
              Each of these signs in once if the authenticator is out of reach. Keep them somewhere
              other than the phone the codes protect. They are shown here and nowhere else.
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
              Scan this with an authenticator app, then type the six-digit code it shows to finish
              turning two-factor authentication on.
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
                  <SettingsTextField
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
            <span>Signing in asks for a code from the authenticator app after the password.</span>
          </p>
        ) : (
          <p className={HINT}>
            A code from an authenticator app, asked for after the password, so a stolen password is
            not enough on its own. Ten single-use recovery codes come with it.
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
  )
}
