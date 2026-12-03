/**
 * The email sent to a newly registered business, read off its own site. Every recipient
 * already has a site, so the copy offers to build or take over that one, not a first site.
 */

import { BIO_NAME, BIO_PHONE } from '../mail/BioUtility.js'
import { firstNameOf } from '../outreach/FirstNameUtility.js'
import {
  OUTREACH_ORIGIN,
  homeUrl,
  renderPlainHtml,
  renderPlainText,
} from '../outreach/OutreachMessageUtility.js'
import { displayName } from './FilingUtility.js'

export const SUBJECT = `${BIO_NAME}, TaylorURL`

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** When the company was registered, in words: "this month", "last month", or the month name. */
export function whenFormed(formedOn, at = new Date()) {
  if (!formedOn) return 'recently'
  const formed = new Date(`${formedOn}T12:00:00Z`)
  const months =
    (at.getUTCFullYear() - formed.getUTCFullYear()) * 12 + at.getUTCMonth() - formed.getUTCMonth()
  if (months <= 0) return 'this month'
  if (months === 1) return 'last month'
  return `in ${MONTHS[formed.getUTCMonth()]}`
}

/** A site's address the way it is said aloud: the host, without the www. */
export function siteShown(website) {
  try {
    return new URL(website).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function paragraphsFor(lead, at = new Date()) {
  const name = displayName(lead.name) || lead.name
  const site = siteShown(lead.website)
  return [
    `Saw ${name} got registered with the state ${whenFormed(lead.formed_on, at)}. Congrats on getting it going!`,
    site
      ? `I had a look at ${site}. If it's still a work in progress, or you'd rather hand it off to someone, that's what I do. I build websites for small businesses around Houston.`
      : `Usually the first thing people do when they hear about a new business is look it up online, so I figured I'd reach out. I build websites for small businesses around Houston.`,
    `If you want a hand with yours, just reply here or text me at ${BIO_PHONE}.`,
  ]
}

/** The link that takes a reader off the list, on this pipeline's own endpoint. */
export function unsubscribeUrlFor(token) {
  return `${OUTREACH_ORIGIN}/api/new-business/unsubscribe?token=${encodeURIComponent(token)}`
}

/**
 * @returns {{ to_address: string, subject: string, body_text: string, body_html: string, unsubscribe: string }}
 */
export function composeFor(lead, at = new Date()) {
  const unsubscribe = unsubscribeUrlFor(lead.unsub_token)
  const content = {
    subject: SUBJECT,
    greeting: firstNameOf(lead.email),
    at,
    paragraphs: paragraphsFor(lead, at),
    track: null,
    contact: { unsubscribe, site: homeUrl(null) },
    styled: false,
  }
  return {
    to_address: String(lead.email).toLowerCase(),
    subject: SUBJECT,
    body_text: renderPlainText(content),
    body_html: renderPlainHtml(content),
    unsubscribe,
  }
}
