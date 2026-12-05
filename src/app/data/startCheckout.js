import { campaignHeld } from './campaign.js'
import { recordLead } from './conversion.js'

const ENDPOINT = '/api/checkout'
const FALLBACK_ERROR = "Couldn't open checkout just now. Please try again."

/**
 * Opens a Stripe checkout for a build and hands back the page to send the
 * buyer to.
 *
 * The redirect is left to the caller rather than done here, because a function
 * that navigates is a function that cannot be tested and cannot be called from
 * anywhere that wanted the URL for another reason.
 *
 * The conversion is reported from here for the same reason the inquiry reports
 * its own from `sendEnquiry`: this is the one place that knows Stripe accepted
 * the request. It counts the checkout being opened rather than the payment
 * landing, which the webhook is what sees; a buyer who reaches Stripe and
 * closes the tab is a funnel that worked and a sale that did not.
 *
 * The brief travels with the payment because this is the last moment it exists.
 * The configurator holds its answers in session storage, which the redirect to
 * Stripe and back through a new tab is under no obligation to survive, and the
 * enquiry path has always sent the same rows. A buyer who pays should not be
 * the one whose answers are lost.
 *
 * @param {{email: string, businessName?: string, website?: string,
 *   brief?: Array<{label: string, value: string}>}} details
 * @returns {Promise<string>} Stripe's own hosted page.
 */
export async function openCheckout({ email, businessName = '', website = '', brief = [] }) {
  const campaign = campaignHeld()
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: email.trim(),
      business_name: businessName.trim(),
      website: website.trim(),
      brief,
    }),
  })

  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.url) {
    throw new Error(payload?.error || 'Something went wrong. Please try again.')
  }

  recordLead('checkout', { held: campaign })
  return payload.url
}

/**
 * Turns a caught checkout error into a user-safe message: the server's own text
 * where it is short enough to trust, otherwise a generic fallback.
 */
export function checkoutErrorMessage(error) {
  return error?.message?.length && error.message.length < 200 ? error.message : FALLBACK_ERROR
}
