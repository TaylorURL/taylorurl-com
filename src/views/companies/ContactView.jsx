import { useRef, useState } from 'react'
import SEO from '@components/seo/SEO'
import SendButton from '@components/conversion/SendButton'
import ContactMethodChoice from '@components/conversion/ContactMethodChoice'
import { BrandLogo } from '@components/marks/BrandLogo'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { Fields } from '@components/site/Fields'
import { Message } from '@components/site/Message'
import { useToast } from '@hooks/chrome/useToast'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  DEFAULT_CONTACT_METHOD,
  SALES_EMAIL,
  SOCIAL_LINKS,
} from '@constants/navigation/NavigationConstants'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { QUESTIONS } from '@lib/constants/enquiries/QuestionConstants.js'
import { BIO_NAME } from '@lib/utils/mail/BioUtility.js'
import { hasMinLength, isValidEmail } from '@utils/forms/ValidationUtility'
import { faultMessage } from '@utils/errors/FaultUtility'
import { retryable } from '@services/loading/RetryImageService'
import { CONTACT } from '@constants/pages/ContactConstants'
import { submitEnquiry } from '@services/leads/EnquiryService'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import './ContactView.css'

const REQUIRED_FIELDS = ['name', 'email', 'phone', 'message']

const BLANK = {
  name: '',
  email: '',
  company: '',
  projectType: '',
  contactMethod: DEFAULT_CONTACT_METHOD,
  phone: '',
  message: '',
}

// Says first that the message is still there, so the sender tries again instead of closing the tab.
const NOT_SENT = 'That message did not send. Nothing you typed was lost, so try it again.'

// The endpoint's email uses these same labels, so renaming a field changes the email too.
const ASKED = QUESTIONS.contact

// The reply-method fields are rendered by a shared component that prefixes its
// ids, so the field a fault belongs to is not always named after it.
const FIELD_IDS = { phone: 'contact-phone' }

// An error in one of these opens the fold first, or focus would land on a hidden field.
const FOLDED = ['phone']

// taylor.website sets the form on a blue message; the studio sets it on a white sheet.
const SLAB = IS_SECOND_SITE
  ? 'tu-on-blue tu-msg is-you tu-contact-slab'
  : 'tu-on-white tu-contact-slab'

const SMS = COMPANY_PHONE_HREF.replace('tel:', 'sms:')

function Fault({ id, error }) {
  if (!error) return null
  return (
    <p id={`${id}-error`} className="tu-error" role="alert">
      {error}
    </p>
  )
}

// Only name, email and message show because that's all the endpoint needs. Both sites use this view with copy from `@constants/pages/ContactConstants`.
export default function ContactView() {
  const toast = useToast()
  const [formData, setFormData] = useState(BLANK)
  const folded = useRef(null)

  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [written, setWritten] = useState('')

  const faultIn = (field, values) => {
    if (field === 'name' && !hasMinLength(values.name, 2)) {
      return 'I need a name to put on the reply.'
    }
    if (field === 'email' && !isValidEmail(values.email)) {
      return 'The reply goes to this address, so check it reads right.'
    }
    if (field === 'message' && !hasMinLength(values.message, 10)) {
      return CONTACT.form.shortMessage
    }
    if (field === 'phone' && values.contactMethod === 'phone' && !hasMinLength(values.phone, 7)) {
      return 'A phone number is needed to return a call. Pick email instead to skip it.'
    }
    return null
  }

  // Checked on blur, not while typing, since an email is invalid until it's finished.
  const handleBlur = e => {
    const fault = faultIn(e.target.name, formData)
    setErrors(current => {
      const next = { ...current }
      if (fault) next[e.target.name] = fault
      else delete next[e.target.name]
      return next
    })
  }

  const validateForm = () => {
    const newErrors = {}
    for (const field of REQUIRED_FIELDS) {
      const fault = faultIn(field, formData)
      if (fault) newErrors[field] = fault
    }

    setErrors(newErrors)
    if (Object.keys(newErrors).length) {
      const first = REQUIRED_FIELDS.find(field => newErrors[field])
      if (FOLDED.includes(first) && folded.current) folded.current.open = true
      document.getElementById(FIELD_IDS[first] || first)?.focus()
    }
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async e => {
    e.preventDefault()

    if (status === 'submitting') return
    if (!validateForm()) return

    setErrors({})
    setStatus('submitting')

    try {
      await submitEnquiry({ ...formData, form: 'contact' })
      setWritten(formData.message.trim())
      setStatus('sent')
      setFormData(BLANK)
    } catch (cause) {
      // A failed send isn't about any one field, and the endpoint's message isn't written for people, so it's a toast.
      setStatus('idle')
      toast(faultMessage(cause, NOT_SENT), 'error')
    }
  }

  const handleChange = e => {
    const next = { ...formData, [e.target.name]: e.target.value }
    if (e.target.name === 'contactMethod' && e.target.value === 'email') {
      next.phone = ''
      setErrors(current => {
        const rest = { ...current }
        delete rest.phone
        return rest
      })
    }
    setFormData(next)
    if (errors[e.target.name] && !faultIn(e.target.name, next)) {
      setErrors(current => {
        const rest = { ...current }
        delete rest[e.target.name]
        return rest
      })
    }
  }

  const described = field => (errors[field] ? `${field}-error` : undefined)

  return (
    <div>
      <SEO
        title={CONTACT.seo.title}
        description={CONTACT.seo.description}
        path="/contact"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Contact', path: '/contact' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'ContactPage',
            url: `${SITE_URL}/contact`,
            mainEntity: { '@id': BUSINESS_ID },
          },
        ]}
      />

      <Band ground="pale" className="tu-contact">
        <h1>{CONTACT.hero.title}</h1>

        <div className="tu-contact-reach">
          <p>Rather talk? Call or text {BIO_NAME.split(' ')[0]}.</p>
          <a href={COMPANY_PHONE_HREF} className="tu-contact-number">
            {COMPANY_PHONE}
          </a>
          <div className="tu-contact-ways">
            <ActionLink href={COMPANY_PHONE_HREF} kind="line">
              Call
            </ActionLink>
            <ActionLink href={SMS} kind="line">
              Text
            </ActionLink>
          </div>
        </div>

        <div className="tu-contact-me">
          {/* The photo shows two people, so it is cropped to the one who answers. */}
          <span className="tu-contact-face">
            <img
              src="/images/trenton-taylor-photo-720.webp"
              alt={BIO_NAME}
              width={720}
              height={393}
              loading="lazy"
              decoding="async"
              {...retryable()}
            />
          </span>
          <Message from="me">{CONTACT.hero.description}</Message>
        </div>

        {status === 'sent' ? (
          // Not a toast: it would vanish in four seconds, taking the only confirmation with it.
          <div
            className="tu-contact-sent"
            role="status"
            ref={node => node?.scrollIntoView({ block: 'center' })}
          >
            <Message size="large" className="tu-contact-written">
              {written}
            </Message>
            <p>Message sent.</p>
            <Message from="me" size="large">
              {CONTACT.form.confirmation}
            </Message>
          </div>
        ) : (
          <div className={SLAB}>
            <Fields as="form" onSubmit={handleSubmit} noValidate>
              <div className="tu-contact-line">
                <label htmlFor="name">{ASKED.name}</label>
                <div>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    autoComplete="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="Your name"
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={described('name')}
                  />
                  <Fault id="name" error={errors.name} />
                </div>
              </div>
              <div className="tu-contact-line">
                <label htmlFor="email">{ASKED.email}</label>
                <div>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder={CONTACT.form.placeholders.email}
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby={described('email')}
                  />
                  <Fault id="email" error={errors.email} />
                </div>
              </div>

              <div>
                <label htmlFor="message">{ASKED.message}</label>
                <textarea
                  id="message"
                  name="message"
                  required
                  rows={5}
                  value={formData.message}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder={CONTACT.form.placeholders.message}
                  aria-invalid={errors.message ? true : undefined}
                  aria-describedby={described('message')}
                />
                <Fault id="message" error={errors.message} />
              </div>

              {/* Nothing in here is required unless the sender asks for a call. */}
              <details ref={folded}>
                <summary>Add More Detail (Optional)</summary>
                <div className="tu-contact-more">
                  <div>
                    <label htmlFor="company">{ASKED.company}</label>
                    <input
                      type="text"
                      id="company"
                      name="company"
                      autoComplete="organization"
                      value={formData.company}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      placeholder={CONTACT.form.placeholders.company}
                    />
                  </div>

                  <fieldset>
                    <legend>{ASKED.projectType}</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {CONTACT.projectTypes.map(kind => (
                        <label key={kind.value} className="tu-tile">
                          <input
                            type="radio"
                            name="projectType"
                            value={kind.value}
                            checked={formData.projectType === kind.value}
                            onChange={handleChange}
                          />
                          {kind.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <ContactMethodChoice
                    value={formData.contactMethod}
                    phone={formData.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.phone}
                    idPrefix="contact"
                  />
                </div>
              </details>

              <SendButton sending={status === 'submitting'}>{CONTACT.form.submit}</SendButton>
            </Fields>
          </div>
        )}

        <dl className="tu-contact-direct">
          <div>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${SALES_EMAIL}`}>{SALES_EMAIL}</a>
            </dd>
          </div>
          <div>
            <dt>{CONTACT.place.label}</dt>
            <dd>{CONTACT.place.value}</dd>
          </div>
          <div>
            <dt>Social</dt>
            <dd className="tu-stores">
              {SOCIAL_LINKS.filter(link => link.href).map(link => (
                <a
                  key={link.brand}
                  className="tu-brand"
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <BrandLogo name={link.brand} />
                  {link.label}
                </a>
              ))}
            </dd>
          </div>
        </dl>
      </Band>
    </div>
  )
}
