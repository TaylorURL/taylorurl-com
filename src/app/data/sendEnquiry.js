import { campaignHeld } from './campaign.js'
import { recordLead } from './conversion.js'

const ENDPOINT = '/api/contact'
const FALLBACK_ERROR = "Couldn't send your message just now. Please try again."

/** Which page the inquiry was written on, where there is a page to read. */
function pathNow() {
  try {
    return typeof location === 'undefined' ? '' : location.pathname
  } catch {
    return ''
  }
}

/**
 * Posts an inquiry to `api/contact.js`, which validates it again and delivers
 * it. Resolves on success; on any non-2xx response throws an Error carrying
 * the server's message (or a generic fallback) for the caller to surface.
 *
 * The conversion is reported from here rather than from each form, because
 * this is the one place that knows the endpoint accepted the inquiry. A form
 * that reported its own would be counting the attempt, and a fourth form added
 * later would silently count nothing at all.
 *
 * `form` says which of them was sent, so a figure can separate the inquiry
 * that came off a cold message from the one that came off the tools.
 */
export async function submitEnquiry({
  form,
  name,
  email,
  company = '',
  projectType = '',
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
      contactMethod,
      phone: phone.trim(),
      message: message.trim(),
      form,
      path: pathNow(),
      campaign,
    }),
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new Error(payload?.error || 'Something went wrong. Please try again.')
  }

  recordLead(form, { held: campaign })
}

/**
 * Turns a caught inquiry error into a user-safe message: the server's own text
 * when it's short enough to trust, otherwise a generic fallback.
 */
export function enquiryErrorMessage(error) {
  return error?.message?.length && error.message.length < 200 ? error.message : FALLBACK_ERROR
}
