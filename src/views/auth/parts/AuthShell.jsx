import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import ConsoleShell from '@components/accounts/ConsoleShell'
import { Container } from '@components/kit/Container'
import { Logo } from '@components/kit/Logo'
import { BUTTONS, CARD, TYPE } from '@constants/kit/KitStyleConstants'
import { FIELD_LABEL } from '@constants/themes/GroundConstants'
import AuthCase from './AuthCase'
import AuthNext from './AuthNext'
import { AUTH_LINK } from '../../../constants/auth/AuthStyleConstants'

// Only errors about this field's value go in `describedBy`; other failures show in the corner.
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
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          value={value}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={event => onChange(event.target.value)}
          className={`field ${isPassword ? 'pr-12' : ''}`.trim()}
        />
        {isPassword && (
          <button
            type="button"
            className="absolute inset-y-0 right-0 inline-flex w-12 cursor-pointer touch-manipulation items-center justify-center text-ink-mute transition-colors duration-150 hover:text-ink"
            onClick={() => setRevealed(current => !current)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
          >
            <Reveal className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * Layout for the account screens.
 * @param statusId - Passing it draws a fixed-height status line for the form's own checks, so the button doesn't move.
 * @param formName - A distinct name per step, or password managers offer to save a 2FA code as the password.
 * @param bought - For a buyer who just paid: no links away, and the panel shows next steps.
 * @param framed - The site bar is already shown, so the screen's own wordmark and home link are left out.
 */
export default function AuthShell({
  title,
  blurb,
  formName,
  autoComplete,
  statusId,
  error,
  busy,
  submitLabel,
  busyLabel,
  onSubmit,
  alternative,
  bought,
  business,
  framed = false,
  children,
}) {
  const wordmark = <Logo />

  return (
    <ConsoleShell>
      <div className={`glow ${framed ? '' : 'min-h-[100dvh]'}`.trim()}>
        <Container className={`flex flex-col ${framed ? '' : 'min-h-[100dvh]'}`.trim()}>
          {/* This page has no site navigation, so it offers two ways back home. */}
          <div
            className={framed ? 'hidden' : 'flex min-h-[72px] items-center justify-between gap-4'}
          >
            {bought ? (
              <span className="auth-back">{wordmark}</span>
            ) : (
              <Link to="/" className="auth-back" aria-label="TaylorURL home">
                {wordmark}
              </Link>
            )}
            {!bought && (
              <Link to="/" className="auth-leave">
                <ArrowLeft className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                <span>Back to the Site</span>
              </Link>
            )}
          </div>

          <div
            className={`grid flex-1 content-center gap-10 pb-16 ${framed ? 'pt-10 sm:pt-16' : 'pt-8 sm:pt-12'} lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:grid-rows-[auto_auto] lg:gap-x-16 lg:gap-y-10`}
          >
            <div>
              <h1 className={TYPE.display}>{title}</h1>
              {blurb && <p className={`${TYPE.lead} mt-5 max-w-[30rem]`}>{blurb}</p>}
            </div>

            <form
              key={formName}
              id={formName}
              name={formName}
              autoComplete={autoComplete}
              className={`${CARD} flex min-w-0 flex-col gap-5 p-6 sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center`}
              onSubmit={event => {
                event.preventDefault()
                if (!busy && onSubmit) onSubmit()
              }}
            >
              <div className="flex flex-col gap-5">{children}</div>

              {statusId && (
                <p
                  id={statusId}
                  role="status"
                  className="-mt-1 min-h-[1.25rem] text-[14px] leading-snug text-[color:var(--danger-on-paper)]"
                >
                  {error || ''}
                </p>
              )}

              {/* No button when nothing is left to submit; a disabled one would look like a missed field. */}

              {submitLabel && (
                <button
                  type="submit"
                  disabled={busy}
                  className={`${BUTTONS.primary} w-full disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {busy ? busyLabel : submitLabel}
                </button>
              )}

              {alternative && (
                <p className="text-center text-[14px] text-ink-mute">
                  {alternative.lead && `${alternative.lead} `}
                  <Link to={alternative.to} className={AUTH_LINK}>
                    {alternative.label}
                  </Link>
                </p>
              )}
            </form>

            <div className="hidden lg:block">
              {bought ? <AuthNext business={business} /> : <AuthCase />}
            </div>
          </div>
        </Container>
      </div>
    </ConsoleShell>
  )
}
