import { useEffect, useRef, useState } from 'react'
import SEO from '@components/seo/SEO'
import SendButton from '@components/conversion/SendButton'
import { CallLink } from '@components/site/CallLink'
import { Fields } from '@components/site/Fields'
import { Message } from '@components/site/Message'
import { Opening } from '@components/site/Opening'
import { useToast } from '@hooks/chrome/useToast'
import { useFormFields } from '@hooks/forms/useFormFields'
import {
  COMPANY_PHONE,
  CONTACT_METHODS,
  DEFAULT_CONTACT_METHOD,
} from '@constants/navigation/NavigationConstants'
import { BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo/SEOConstants'
import { START_ADD_ONS, START_SERVICES } from '@constants/pages/ServiceConstants'
import { QUESTIONS } from '@lib/constants/enquiries/QuestionConstants.js'
import { hasMinLength, isValidEmail } from '@utils/forms/ValidationUtility'
import { faultMessage } from '@utils/errors/FaultUtility'
import { submitEnquiry } from '@services/leads/EnquiryService'
import StartChoice from './parts/StartChoice'
import StartPicked from './parts/StartPicked'
import './StartView.css'

const EMPTY = {
  name: '',
  company: '',
  email: '',
  phone: '',
  contactMethod: DEFAULT_CONTACT_METHOD,
  service: '',
  website: '',
  message: '',
}

// Read from the set the inbox notice reports under, so the two cannot be worded differently.
const ASKED = QUESTIONS.start

// The notice has no field for the current site, so it rides inside the message.
const SITE_ASKED = 'Current website, if there is one'

const NOT_SENT = 'Your message did not send. Everything you typed is still here, so try again.'

/** The website has its own box on the page but goes out inside the message, where the notice has room for it. */
function messageFrom(fields) {
  const written = fields.message.trim()
  const site = fields.website.trim()
  return site ? `${written}\n\n${SITE_ASKED}: ${site}` : written
}

/** What sits under a field: the fault when it was refused. */
function Hint({ id, error }) {
  if (!error) return null
  return (
    <p id={`${id}-error`} className="tu-error" role="alert">
      {error}
    </p>
  )
}

/**
 * Every pick is optional and five boxes show; the rest stays folded because the long form was
 * opened 532 times in ninety days and sent four times.
 */
export default function StartView() {
  const toast = useToast()
  const { fields, setFields, errors, setErrors, change } = useFormFields(EMPTY)
  const [status, setStatus] = useState('idle')
  const [addOns, setAddOns] = useState([])
  const [newest, setNewest] = useState('')
  const form = useRef(null)

  // Whatever was picked or typed before the scripts arrived is still in the boxes, so it is read back.
  useEffect(() => {
    const early = new FormData(form.current)
    const held = Object.keys(EMPTY).filter(name => early.get(name))
    setFields(blank => ({
      ...blank,
      ...Object.fromEntries(held.map(name => [name, early.get(name)])),
    }))
    setAddOns(early.getAll('addOns'))
  }, [setFields])

  const toggleAddOn = name => {
    const on = !addOns.includes(name)
    setAddOns(held => (on ? [...held, name] : held.filter(picked => picked !== name)))
    setNewest(on ? name : '')
  }

  const faultIn = held => {
    if (!hasMinLength(held.name, 2)) return { field: 'name', fault: 'Add your name.' }
    if (!hasMinLength(held.company, 2)) {
      return { field: 'company', fault: 'Add the name of the business.' }
    }
    if (!isValidEmail(held.email)) {
      return { field: 'email', fault: 'Check the email address. That is where I send the reply.' }
    }
    if (held.contactMethod === 'phone' && !hasMinLength(held.phone, 7)) {
      return {
        field: 'phone',
        fault: 'I need a phone number to call you. Pick email if you would rather skip it.',
      }
    }
    if (!hasMinLength(held.message, 10)) {
      return {
        field: 'message',
        fault: 'Write at least a sentence about the project.',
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
      document.getElementById(found.field)?.focus()
      return
    }

    setErrors({})
    setStatus('submitting')
    try {
      await submitEnquiry({
        form: 'start',
        name: fields.name,
        email: fields.email,
        company: fields.company,
        contactMethod: fields.contactMethod,
        phone: fields.phone,
        projectType: fields.service,
        addOns: addOns.join(', '),
        message: messageFrom(fields),
      })
      setStatus('sent')
      setFields(EMPTY)
      setAddOns([])
    } catch (cause) {
      setStatus('idle')
      toast(faultMessage(cause, NOT_SENT), 'error')
    }
  }

  const described = (field, note) => (errors[field] ? `${field}-error` : note && `${field}-note`)

  return (
    <div>
      <SEO
        title="Start a Website, App or Software Project"
        description="Tell me what you need built: a website, an app, or software. I reply within an hour in most cases, and you get a written plan and price before you pay anything."
        path="/start"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Start a Project', path: '/start' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'ContactPage',
            url: `${SITE_URL}/start`,
            mainEntity: { '@id': BUSINESS_ID },
          },
        ]}
      />

      <Opening
        className="tu-start"
        title="Tell me what you need."
        lead="I reply with a written plan and price, usually within the hour."
        actions={<CallLink place="start">Rather talk? Call or text {COMPANY_PHONE}</CallLink>}
      >
        {status === 'sent' ? (
          <div role="status" ref={node => node?.scrollIntoView({ block: 'center' })}>
            <Message from="me" size="large" className="tu-start-sent">
              <b>Sent. Thank you.</b> I will get back to you within an hour in most cases.
            </Message>
          </div>
        ) : (
          <Fields as="form" ref={form} onSubmit={submit} noValidate>
            <div className="tu-start-picks">
              <div className="tu-start-choices">
                <fieldset>
                  <legend>{ASKED.projectType}</legend>
                  <div className="tu-start-services">
                    {START_SERVICES.map((service, index) => (
                      <StartChoice
                        key={service.slug}
                        service={service}
                        type="radio"
                        id={index === 0 ? 'service' : undefined}
                        name="service"
                        checked={fields.service === service.name}
                        onChange={event => {
                          change(event)
                          setNewest(service.name)
                        }}
                      />
                    ))}
                  </div>
                </fieldset>

                {START_ADD_ONS.length > 0 && (
                  <fieldset className="tu-start-addons">
                    <legend>{ASKED.addOns}</legend>
                    {/* Folded on a phone only; StartView.css holds it open on anything wider. */}
                    <details>
                      <summary>See all {START_ADD_ONS.length} add-ons</summary>
                      <div className="tu-start-extras">
                        {START_ADD_ONS.map(service => (
                          <StartChoice
                            key={service.slug}
                            service={service}
                            type="checkbox"
                            name="addOns"
                            checked={addOns.includes(service.name)}
                            onChange={() => toggleAddOn(service.name)}
                          />
                        ))}
                      </div>
                    </details>
                  </fieldset>
                )}
              </div>
              <StartPicked
                picks={fields.service ? [fields.service, ...addOns] : addOns}
                newest={newest}
              />
            </div>

            <div className="tu-start-you" id="your-details">
              <h2>Where do I send it?</h2>
              <div>
                <label htmlFor="name">{ASKED.name}</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  autoComplete="name"
                  required
                  value={fields.name}
                  onChange={change}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={described('name')}
                  placeholder="Your name"
                />
                <Hint id="name" error={errors.name} />
              </div>
              <div>
                <label htmlFor="company">{ASKED.company}</label>
                <input
                  type="text"
                  id="company"
                  name="company"
                  autoComplete="organization"
                  required
                  value={fields.company}
                  onChange={change}
                  aria-invalid={errors.company ? true : undefined}
                  aria-describedby={described('company')}
                  placeholder="What the business is called"
                />
                <Hint id="company" error={errors.company} />
              </div>
              <div>
                <label htmlFor="email">{ASKED.email}</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={fields.email}
                  onChange={change}
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={described('email')}
                  placeholder="you@yourbusiness.com"
                />
                <Hint id="email" error={errors.email} />
              </div>
              <div>
                {/* Optional sits on the label's line so the row's boxes line up; screen readers get it from the field's description. */}
                <div className="flex justify-between gap-3">
                  <label htmlFor="phone">{ASKED.phone}</label>
                  <span id="phone-note">Optional</span>
                </div>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  autoComplete="tel"
                  value={fields.phone}
                  onChange={change}
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={described('phone', true)}
                  placeholder="(281) 555-0100"
                />
                <Hint id="phone" error={errors.phone} />
              </div>
              <div className="is-wide">
                <label htmlFor="message">{ASKED.message}</label>
                <textarea
                  id="message"
                  name="message"
                  required
                  rows={4}
                  value={fields.message}
                  onChange={change}
                  aria-invalid={errors.message ? true : undefined}
                  aria-describedby={described('message')}
                  placeholder="What the business does and what the site has to do. A sentence is enough."
                />
                <Hint id="message" error={errors.message} />
              </div>

              <details className="is-wide">
                <summary>Add More Detail (Optional)</summary>
                <div className="tu-start-more">
                  <div>
                    <label htmlFor="website">{SITE_ASKED}</label>
                    <input
                      type="text"
                      id="website"
                      name="website"
                      autoComplete="url"
                      value={fields.website}
                      onChange={change}
                      placeholder="yourbusiness.com"
                    />
                  </div>
                  <fieldset>
                    <legend>{ASKED.contactMethod}</legend>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {CONTACT_METHODS.map(method => (
                        <label key={method.value} className="tu-tile">
                          <input
                            type="radio"
                            name="contactMethod"
                            value={method.value}
                            checked={fields.contactMethod === method.value}
                            onChange={change}
                          />
                          {method.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </details>

              <SendButton sending={status === 'submitting'}>Get My Plan and Price</SendButton>
            </div>
          </Fields>
        )}
      </Opening>
    </div>
  )
}
