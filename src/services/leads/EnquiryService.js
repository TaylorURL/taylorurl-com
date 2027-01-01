import { faultFromResponse } from '../../utils/errors/FaultUtility.js'
import { campaignHeld, referrerNow } from './CampaignService.js'
import { claimLead, recordLead } from './ConversionService.js'
import { sendIDs } from './SendIDService.js'

const ENDPOINT = '/api/contact'
const FALLBACK_ERROR = "Couldn't send your message just now. Please try again."

const enquiries = sendIDs()

function pathNow() {
  try {
    return typeof location === 'undefined' ? '' : location.pathname
  } catch {
    return ''
  }
}

// Posts an inquiry to `api/contact.js`; a non-2xx throws an Error with a sentence fit for the
// sender. The conversion is reported here, the one place that knows the endpoint accepted it.
export async function submitEnquiry({
  form,
  name,
  email,
  company = '',
  projectType = '',
  addOns = '',
  contactMethod = 'either',
  phone = '',
  message,
}) {
  const campaign = campaignHeld()
  const typed = {
    name: name.trim(),
    email: email.trim(),
    company: company.trim(),
    projectType,
    addOns,
    contactMethod,
    phone: phone.trim(),
    message: message.trim(),
    form,
  }
  const words = JSON.stringify(typed)
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...typed,
      send_id: enquiries.idFor(words),
      path: pathNow(),
      campaign,
      referrer: referrerNow(),
    }),
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    // A gateway or rate limiter can answer instead of the endpoint, so the body
    // is turned into a readable sentence here.
    throw new Error(faultFromResponse(response, payload, FALLBACK_ERROR))
  }

  enquiries.sent(words)

  // Sending twice in one visit is one conversion.
  if (!claimLead(form, email)) return

  recordLead(form, {
    held: campaign,
    person: { name: typed.name, email: typed.email, phone: typed.phone },
  })
}
