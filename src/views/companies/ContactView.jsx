import { useRef, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import SEO from '@components/seo/SEO'
import SendButton from '@components/conversion/SendButton'
import ContactMethodChoice from '@components/conversion/ContactMethodChoice'
import { Container } from '@components/kit/Container'
import { CARD, TYPE } from '@constants/kit/KitStyleConstants'
import { useToast } from '@hooks/chrome/useToast'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  DEFAULT_CONTACT_METHOD,
  SALES_EMAIL,
} from '@constants/navigation/NavigationConstants'
import { FIELD_FAULT, FIELD_LABEL } from '@constants/themes/GroundConstants'
import { BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo/SEOConstants'
import { QUESTIONS } from '@lib/constants/enquiries/QuestionConstants.js'
import { BIO_NAME } from '@lib/utils/mail/BioUtility.js'
import { hasMinLength, isValidEmail } from '@utils/forms/ValidationUtility'
import { faultMessage } from '@utils/errors/FaultUtility'
import { retryable } from '@utils/loading/RetryImageUtility'
import { CONTACT } from '@constants/pages/ContactConstants'
import { submitEnquiry } from '@services/leads/EnquiryService'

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

/** The photo shows two people, so the circle is cropped to the one who answers. */
function Face({ size = 52 }) {
  return (
    <img
      src="/images/trenton-taylor-photo-360.webp"
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full object-cover object-[64%_30%]"
      {...retryable()}
    />
  )
}

function Fault({ id, error }) {
  if (!error) return null
  return (
    <p id={`${id}-error`} className={FIELD_FAULT} role="alert">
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

      <section className="wa-hero-band pb-16 pt-12 sm:pb-24 sm:pt-20">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-10">
          <div>
            <h1 className={TYPE.display}>{CONTACT.hero.title}</h1>
            <p className={`${TYPE.lead} mt-5 max-w-[30rem]`}>{CONTACT.hero.description}</p>
          </div>

          <div
            className={`${CARD} min-w-0 p-6 sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start`}
          >
            {status === 'sent' ? (
              // Not a toast: it would vanish in four seconds, taking the only confirmation with it.
              <div className="flex items-start gap-4 py-4" role="status">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[rgba(74,222,128,0.14)] text-[color:var(--live)]">
                  <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <div>
                  <p className={TYPE.h3}>Message sent.</p>
                  <p className={`${TYPE.body} mt-1`}>{CONTACT.form.confirmation}</p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="name" className={FIELD_LABEL}>
                      {ASKED.name}
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      autoComplete="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className="field"
                      placeholder="Your name"
                      aria-invalid={errors.name ? true : undefined}
                      aria-describedby={described('name')}
                    />
                    <Fault id="name" error={errors.name} />
                  </div>
                  <div>
                    <label htmlFor="email" className={FIELD_LABEL}>
                      {ASKED.email}
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      autoComplete="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className="field"
                      placeholder={CONTACT.form.placeholders.email}
                      aria-invalid={errors.email ? true : undefined}
                      aria-describedby={described('email')}
                    />
                    <Fault id="email" error={errors.email} />
                  </div>
                </div>

                <div>
                  <label htmlFor="message" className={FIELD_LABEL}>
                    {ASKED.message}
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    required
                    rows={5}
                    value={formData.message}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className="field resize-none py-3"
                    placeholder={CONTACT.form.placeholders.message}
                    aria-invalid={errors.message ? true : undefined}
                    aria-describedby={described('message')}
                  />
                  <Fault id="message" error={errors.message} />
                </div>

                {/* Nothing in here is required unless the sender asks for a call. */}

                <details ref={folded} className="group rounded-[12px] bg-[var(--card-hi)]">
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-[15px] font-medium text-[color:var(--link)] [&::-webkit-details-marker]:hidden">
                    <Plus
                      className="h-4 w-4 transition-transform duration-150 group-open:rotate-45"
                      aria-hidden="true"
                    />
                    Add More Detail (Optional)
                  </summary>
                  <div className="space-y-6 px-4 pb-5 pt-2">
                    <div>
                      <label htmlFor="company" className={FIELD_LABEL}>
                        {ASKED.company}
                      </label>
                      <input
                        type="text"
                        id="company"
                        name="company"
                        autoComplete="organization"
                        value={formData.company}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        className="field"
                        placeholder={CONTACT.form.placeholders.company}
                      />
                    </div>

                    <fieldset>
                      <legend className={FIELD_LABEL}>{ASKED.projectType}</legend>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {CONTACT.projectTypes.map(kind => (
                          <label key={kind.value} className="relative block cursor-pointer">
                            <input
                              type="radio"
                              name="projectType"
                              value={kind.value}
                              checked={formData.projectType === kind.value}
                              onChange={handleChange}
                              className="sr-only"
                            />
                            <span className="choice-tile text-center">{kind.label}</span>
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

                <div className="pt-1 [&>button]:w-full">
                  <SendButton sending={status === 'submitting'}>{CONTACT.form.submit}</SendButton>
                </div>
              </form>
            )}
          </div>

          <div className="space-y-3">
            <a
              href={COMPANY_PHONE_HREF}
              className={`${CARD} flex items-center gap-4 p-5 transition-colors hover:bg-[var(--card-hi)]`}
            >
              <Face />
              <span>
                <span className="block text-[15px] font-medium text-ink">
                  Rather talk? Call or text {BIO_NAME.split(' ')[0]}.
                </span>
                <span className="mt-0.5 block text-[20px] font-semibold tracking-[-0.01em] text-[color:var(--link)]">
                  {COMPANY_PHONE}
                </span>
              </span>
            </a>
            <dl className={`${CARD} grid gap-4 px-5 py-4 sm:grid-cols-2`}>
              <div className="min-w-0">
                <dt className={TYPE.small}>Email</dt>
                <dd className="mt-0.5 truncate text-[16px] font-medium">
                  <a
                    href={`mailto:${SALES_EMAIL}`}
                    className="text-[color:var(--link)] hover:text-ink"
                  >
                    {SALES_EMAIL}
                  </a>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className={TYPE.small}>{CONTACT.place.label}</dt>
                <dd className="mt-0.5 text-[16px] font-medium text-ink">{CONTACT.place.value}</dd>
              </div>
            </dl>
          </div>
        </Container>
      </section>
    </div>
  )
}
