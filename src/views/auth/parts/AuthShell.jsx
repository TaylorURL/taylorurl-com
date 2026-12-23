import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import Waiting from '@components/app-shell/Waiting'
import { Logo } from '@components/kit/Logo'
import { Fields } from '@components/site/Fields'
import { Message } from '@components/site/Message'
import SitesUp from './SitesUp'
import '../auth.css'

const SHORT_TITLE = 10

// Only errors about this field's value go in `describedBy`; other failures are the form's `fault`.
export function Field({
  id,
  label,
  type,
  value,
  onChange,
  autoComplete,
  autoFocus,
  invalid,
  describedBy,
}) {
  const [revealed, setRevealed] = useState(false)
  const isPassword = type === 'password'
  const Reveal = revealed ? EyeOff : Eye

  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="tu-auth-field">
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          value={value}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={event => onChange(event.target.value)}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed(current => !current)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
          >
            <Reveal className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}

/** What a form has to say that is not a fault: a link on its way, a password saved. */
export function Note({ children }) {
  return (
    <Message from="me" role="status" className="tu-auth-note">
      {children}
    </Message>
  )
}

/** The blank screen while an account or a payment is read. */
export function AuthWait({ visible, label }) {
  return (
    <div className="tu-auth-wait">
      <Waiting visible={visible} label={label} />
    </div>
  )
}

/**
 * Layout for the account screens: the form, and beside it a drawing of what the form does.
 * @param statusId - Passing it draws a fixed-height status line for the form's own checks, so the button doesn't move.
 * @param fault - A failure that belongs to no one field, read out when it appears.
 * @param formName - A distinct name per step, or password managers offer to save a 2FA code as the password.
 * @param bought - For a buyer who just paid: no links away.
 * @param ground - The ground the drawing stands on.
 */
export default function AuthShell({
  title,
  blurb,
  formName,
  autoComplete,
  statusId,
  error,
  fault,
  busy,
  submitLabel,
  busyLabel,
  onSubmit,
  alternative,
  bought,
  ground = 'blue',
  scene,
  children,
}) {
  return (
    <div className="tu-auth">
      <div className="tu-auth-side">
        <div className="tu-auth-bar">
          {bought ? (
            <Logo />
          ) : (
            <>
              <Link to="/" className="tu-auth-home" aria-label="TaylorURL home">
                <Logo />
              </Link>
              <Link to="/" className="tu-act tu-auth-back">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to the Site
              </Link>
            </>
          )}
        </div>

        <div className="tu-auth-main">
          <h1 className={title.length > SHORT_TITLE ? 'is-long' : undefined}>{title}</h1>
          {blurb && <p className="tu-auth-blurb">{blurb}</p>}

          <Fields
            as="form"
            key={formName}
            id={formName}
            name={formName}
            autoComplete={autoComplete}
            onSubmit={event => {
              event.preventDefault()
              if (!busy && onSubmit) onSubmit()
            }}
          >
            {children}

            {statusId && (
              <p id={statusId} role="status" className="tu-auth-status">
                {error || ''}
              </p>
            )}
            <div role="alert" className="tu-auth-fault">
              {fault && <Message from="me">{fault}</Message>}
            </div>

            {/* No button when nothing is left to submit; a disabled one would look like a missed field. */}
            {submitLabel && (
              <button type="submit" disabled={busy} className="tu-act is-fill">
                {busy ? busyLabel : submitLabel}
              </button>
            )}

            {alternative && (
              <p className="tu-auth-other">
                {alternative.lead && `${alternative.lead} `}
                <Link to={alternative.to} className="tu-act is-text">
                  {alternative.label}
                </Link>
              </p>
            )}
          </Fields>
        </div>

        {!bought && <SitesUp />}
      </div>

      <div className={`tu-auth-scene tu-on-${ground}`}>{scene}</div>
    </div>
  )
}
