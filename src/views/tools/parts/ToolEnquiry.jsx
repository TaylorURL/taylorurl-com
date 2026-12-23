import { useState } from 'react'
import ContactMethodChoice from '@components/conversion/ContactMethodChoice'
import EnquirySend from '@components/conversion/EnquirySend'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Fields } from '@components/site/Fields'
import { Question } from '@components/site/Question'
import { QUESTIONS } from '@lib/constants/enquiries/QuestionConstants.js'
import { useToast } from '@hooks/chrome/useToast'
import { useFormFields } from '@hooks/forms/useFormFields'
import { faultMessage } from '@utils/errors/FaultUtility'
import { hasMinLength, isValidEmail } from '@utils/forms/ValidationUtility'
import { submitEnquiry } from '@services/leads/EnquiryService'

const EMPTY = { name: '', email: '', contactMethod: 'either', phone: '', message: '' }

const NOT_SENT = 'That message did not send. Try it again in a moment.'

// Worded the same as the inbox notice, read from one shared set.
const ASKED = QUESTIONS.tools

/**
 * The offer a tool ends on, once it has found something: the findings, and a form that sends them.
 * @param {object} props
 * @param {Array<{ label: string, value: string }>} props.summary - Findings sent with the message.
 * @param {string} props.projectType - Which tool the inquiry came from.
 * @param {string} props.idPrefix - Prefix for field ids, so two tools' forms never share ids.
 * @param {string} [props.placeholder] - The prompt in the message field.
 */
export default function ToolEnquiry({ summary, projectType, idPrefix, placeholder }) {
  const toast = useToast()
  const { fields, setFields, errors, setErrors, change } = useFormFields(EMPTY)
  const [status, setStatus] = useState('idle')

  // Same rules the endpoint applies, so faults show before the round trip.
  const faultIn = held => {
    if (!hasMinLength(held.name, 2)) return { field: 'name', fault: 'Add your name.' }
    if (!isValidEmail(held.email)) {
      return { field: 'email', fault: 'Check the email address. The reply has nowhere else to go.' }
    }
    if (!hasMinLength(held.message, 10)) {
      return {
        field: 'message',
        fault: 'Add a line or two about the work so the reply is worth reading.',
      }
    }
    return null
  }

  const submit = async event => {
    event.preventDefault()
    if (status === 'submitting') return

    const found = faultIn(fields)
    if (found) {
      setErrors({ [found.field]: found.fault })
      document.getElementById(`${idPrefix}-${found.field}`)?.focus()
      return
    }

    setErrors({})
    setStatus('submitting')
    try {
      await submitEnquiry({
        form: 'tools',
        name: fields.name,
        email: fields.email,
        contactMethod: fields.contactMethod,
        phone: fields.phone,
        projectType,
        message: [
          fields.message.trim(),
          '',
          ...summary.map(row => `${row.label}: ${row.value}`),
        ].join('\n'),
      })
      setStatus('sent')
      setFields(EMPTY)
    } catch (cause) {
      // A toast, not a line in the form, so it does not read as a fourth field gone wrong.
      setStatus('idle')
      toast(faultMessage(cause, NOT_SENT), 'error')
    }
  }

  const sent = status === 'sent'

  return (
    <Band ground="blue" className="tu-offer">
      <Question>
        {summary.length > 0 ? 'Can you fix this for me?' : 'Can you look after it?'}
      </Question>
      <div className="tu-offer-body">
        <div>
          <Answer>Yes. Tell me what you need and I will write back with a plan and a price.</Answer>
          {summary.length > 0 && (
            <details>
              <summary>What the message carries</summary>
              <dl>
                {summary.map(row => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </div>

        {sent ? (
          <div role="status">
            <Answer>Sent. Thank you.</Answer>
            <p>I will get back to you within an hour in most cases.</p>
          </div>
        ) : (
          <Fields as="form" onSubmit={submit}>
            <div className="tu-offer-pair">
              <div>
                <label htmlFor={`${idPrefix}-name`}>{ASKED.name}</label>
                <input
                  type="text"
                  id={`${idPrefix}-name`}
                  name="name"
                  autoComplete="name"
                  required
                  value={fields.name}
                  onChange={change}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? `${idPrefix}-name-error` : undefined}
                  placeholder="Your name"
                />
                {errors.name && (
                  <p id={`${idPrefix}-name-error`} className="tu-error" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor={`${idPrefix}-email`}>{ASKED.email}</label>
                <input
                  type="email"
                  id={`${idPrefix}-email`}
                  name="email"
                  autoComplete="email"
                  required
                  value={fields.email}
                  onChange={change}
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={errors.email ? `${idPrefix}-email-error` : undefined}
                  placeholder="you@yourbusiness.com"
                />
                {errors.email && (
                  <p id={`${idPrefix}-email-error`} className="tu-error" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-message`}>{ASKED.message}</label>
              <textarea
                id={`${idPrefix}-message`}
                name="message"
                required
                rows={4}
                value={fields.message}
                onChange={change}
                aria-invalid={errors.message ? true : undefined}
                aria-describedby={errors.message ? `${idPrefix}-message-error` : undefined}
                placeholder={placeholder}
              />
              {errors.message && (
                <p id={`${idPrefix}-message-error`} className="tu-error" role="alert">
                  {errors.message}
                </p>
              )}
            </div>

            <ContactMethodChoice
              value={fields.contactMethod}
              phone={fields.phone}
              onChange={change}
              idPrefix={idPrefix}
            />

            <EnquirySend sending={status === 'submitting'}>Get a Plan and a Price</EnquirySend>
          </Fields>
        )}
      </div>
    </Band>
  )
}
