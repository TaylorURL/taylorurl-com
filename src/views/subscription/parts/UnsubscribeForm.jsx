import { useId, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { unsubscribeAddress } from '@services/leads/SubscriptionService'
import { useToast } from '@hooks/chrome/useToast'
import { BUTTONS } from '@constants/kit/KitStyleConstants'
import { FIELD_LABEL } from '@constants/themes/GroundConstants'
import { faultMessage } from '@utils/errors/FaultUtility'
import { isValidEmail } from '@utils/forms/ValidationUtility'

const NOT_TAKEN_OFF = 'That address could not be taken off the list. Try it again in a moment.'

/**
 * Unsubscribe by typed address, for a reader without the link. Success goes back to the page so both
 * routes end on the same message.
 *
 * @param {object} props
 * @param {() => void} props.onDone - Called once the address is off.
 */
export default function UnsubscribeForm({ onDone }) {
  const toast = useToast()
  const fieldId = useId()
  const faultId = `${fieldId}-fault`
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle')
  const [fault, setFault] = useState(null)

  const handleSubmit = async event => {
    event.preventDefault()
    if (status === 'submitting') return

    const trimmed = email.trim()
    if (!isValidEmail(trimmed)) {
      setFault('Enter a valid email address.')
      return
    }

    setFault(null)
    setStatus('submitting')

    try {
      await unsubscribeAddress(trimmed)
      onDone()
    } catch (cause) {
      // A send failure goes to a toast, not under the field, so the reader does not fix an address that is right.
      setStatus('idle')
      toast(faultMessage(cause, NOT_TAKEN_OFF), 'error')
    }
  }

  return (
    <div className="mt-7">
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor={fieldId} className={FIELD_LABEL}>
          Email address
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id={fieldId}
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            disabled={status === 'submitting'}
            onChange={event => setEmail(event.target.value)}
            aria-invalid={fault ? 'true' : undefined}
            aria-describedby={fault ? faultId : undefined}
            className="field flex-1 disabled:[--field-ring:transparent]"
            placeholder="you@yourbusiness.com"
          />
          <button
            type="submit"
            disabled={status === 'submitting'}
            className={`${BUTTONS.primary} disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {status === 'submitting' ? 'Unsubscribing' : 'Unsubscribe'}
          </button>
        </div>
        {/* Carries an icon because red alone says nothing to a reader who cannot see it. */}
        {fault && (
          <p
            id={faultId}
            role="alert"
            className="mt-2 flex items-start gap-2 text-[14px] leading-snug text-[color:var(--danger-on-paper)]"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 flex-shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{fault}</span>
          </p>
        )}
      </form>
    </div>
  )
}
