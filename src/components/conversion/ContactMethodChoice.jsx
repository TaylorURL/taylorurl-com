import { FIELD_FAULT, FIELD_LABEL } from '@constants/themes/GroundConstants'
import { CONTACT_METHODS } from '@constants/navigation/NavigationConstants'
import { REPLY_QUESTIONS } from '@lib/constants/enquiries/QuestionConstants.js'

// A real radio group styled with `peer-`, so the browser handles keyboard use. The phone field
// shows only when a call is wanted. Labels come from REPLY_QUESTIONS so the inbox notice matches.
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
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className={FIELD_LABEL}>{REPLY_QUESTIONS.contactMethod}</legend>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {CONTACT_METHODS.map(method => (
            <label key={method.value} className="relative block cursor-pointer">
              <input
                type="radio"
                name="contactMethod"
                value={method.value}
                checked={value === method.value}
                onChange={onChange}
                className="sr-only"
              />
              <span className="choice-tile">{method.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {wantsCall && (
        <div>
          <label htmlFor={phoneId} className={FIELD_LABEL}>
            {REPLY_QUESTIONS.phone}
          </label>
          <input
            type="tel"
            id={phoneId}
            name="phone"
            autoComplete="tel"
            value={phone}
            onChange={onChange}
            onBlur={onBlur}
            className="field"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${phoneId}-error` : undefined}
          />
          {error && (
            <p id={`${phoneId}-error`} role="alert" className={FIELD_FAULT}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
