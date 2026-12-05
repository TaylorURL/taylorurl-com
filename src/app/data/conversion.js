/**
 * The moment an inquiry is actually sent, reported to Google Analytics.
 *
 * The property counts arrivals on its own. What a campaign decision rests on
 * is the step after the arrival - which towns, trades and openers produce
 * somebody who writes in - and only the form can report that.
 *
 * It fires on the answer from the endpoint rather than on the submit event: a
 * form that was refused for a missing field is not a lead, and counting the
 * attempt would put a conversion against every visitor who mistyped an
 * address.
 *
 * The campaign travels with the event rather than being left to the property's
 * own attribution. Google credits a conversion to the session's campaign, and
 * the session's campaign is read off the address the reader is on - which by
 * the time a form is filled in is an untagged page of the site. Sending the
 * held tags as parameters is what keeps the answer attached to the message
 * that produced it.
 */

import { campaignHeld } from './campaign.js'

/**
 * The event name. `generate_lead` is one of Google's own recommended events,
 * which is what lets the property mark it as a key event without a custom
 * definition being registered first.
 */
export const LEAD_EVENT = 'generate_lead'

/** The parameters the event carries, keyed as the campaign fields are named. */
export function leadEventParams(form, held) {
  return {
    form,
    campaign_source: held?.utm_source || '',
    campaign_medium: held?.utm_medium || '',
    campaign_name: held?.utm_campaign || '',
    campaign_term: held?.utm_term || '',
    campaign_content: held?.utm_content || '',
  }
}

/**
 * Reports one delivered inquiry.
 *
 * `gtag` is declared by the snippet in the page head and is absent while the
 * tag is still loading, blocked, or being rendered at build time. A missing
 * one costs this event and nothing else, so it is read at the moment of use
 * rather than depended on.
 *
 * @param {string} form Which form was sent: `contact`, `start` or `tools`.
 * @param {{held?: object|null, tag?: Function|null}} [where]
 */
export function recordLead(form, { held = campaignHeld(), tag = globalThis.gtag } = {}) {
  if (typeof tag !== 'function') return null
  const params = leadEventParams(form, held)
  tag('event', LEAD_EVENT, params)
  return params
}
