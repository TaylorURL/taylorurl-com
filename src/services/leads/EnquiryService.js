import { faultFromResponse } from '../../utils/errors/FaultUtility.js'
import { campaignHeld, referrerNow } from './CampaignService.js'
import { claimLead, recordLead } from './ConversionService.js'

const ENDPOINT = '/api/contact'
const FALLBACK_ERROR = "Couldn't send your message just now. Please try again."

function pathNow() {
  try {
    return typeof location === 'undefined' ? '' : location.pathname
  } catch {
    return ''
  }
}

/**
 * Posts an inquiry to `api/contact.js`. Resolves on success; on a non-2xx
 * answer throws an Error with a sentence fit to show the sender. The conversion
 * is reported here, the one place that knows the endpoint accepted it. Name,
 * email and phone go to the tag so the conversion can be matched to its click.
 */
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
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: name.trim(),
      email: email.trim(),
      company: company.trim(),
      projectType,
      addOns,
      contactMethod,
      phone: phone.trim(),
      message: message.trim(),
      form,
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

  // Sending twice in one visit is one conversion.
  if (!claimLead(form, email)) return

  recordLead(form, {
    held: campaign,
    person: { name: name.trim(), email: email.trim(), phone: phone.trim() },
  })
}
