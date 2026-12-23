import { useId, useState } from 'react'
import { Fields } from '@components/site/Fields'
import { unsubscribeAddress } from '@services/leads/SubscriptionService'
import { useToast } from '@hooks/chrome/useToast'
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
    <Fields as="form" onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor={fieldId}>Email address</label>
        <div className="tu-list-ask">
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
            placeholder="you@yourbusiness.com"
          />
          <button
            type="submit"
            disabled={status === 'submitting'}
            className="tu-act is-fill disabled:cursor-not-allowed disabled:opacity-60"
          >
            {status === 'submitting' ? 'Unsubscribing' : 'Unsubscribe'}
          </button>
        </div>
        {fault && (
          <p id={faultId} role="alert" className="tu-error">
            {fault}
          </p>
        )}
      </div>
    </Fields>
  )
}
