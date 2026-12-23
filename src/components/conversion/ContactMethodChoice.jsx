import { CONTACT_METHODS } from '@constants/navigation/NavigationConstants'
import { REPLY_QUESTIONS } from '@lib/constants/enquiries/QuestionConstants.js'

// The phone field shows only when a call is wanted. Labels come from REPLY_QUESTIONS so the inbox
// notice matches. Its look comes from the `Fields` around it.
export default function ContactMethodChoice({
  value,
  phone,
  onChange,
  onBlur,
  error,
  idPrefix = 'contact',
}) {
  const wantsCall = value === 'phone' || value === 'either'
  const phoneId = `${idPrefix}-phone`

  return (
    <div className="grid gap-[22px]">
      <fieldset>
        <legend>{REPLY_QUESTIONS.contactMethod}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {CONTACT_METHODS.map(method => (
            <label key={method.value} className="tu-tile">
              <input
                type="radio"
                name="contactMethod"
                value={method.value}
                checked={value === method.value}
                onChange={onChange}
              />
              {method.label}
            </label>
          ))}
        </div>
      </fieldset>

      {wantsCall && (
        <div>
          <label htmlFor={phoneId}>{REPLY_QUESTIONS.phone}</label>
          <input
            type="tel"
            id={phoneId}
            name="phone"
            autoComplete="tel"
            value={phone}
            onChange={onChange}
            onBlur={onBlur}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${phoneId}-error` : undefined}
          />
          {error && (
            <p id={`${phoneId}-error`} role="alert" className="tu-error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
