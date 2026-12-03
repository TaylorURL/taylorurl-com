/**
 * The two letters for a business sued over website accessibility. Every fact comes
 * from the public case record. There is no third letter, on purpose.
 */

import { BIO_NAME, BIO_PHONE } from '../../mail/BioUtility.js'
import { spokenName } from '../PreviewUtility.js'
import { courtPhrase } from '../prospects/LawsuitUtility.js'
import { bareHost, plainLetter, threaded } from './PlainLetterUtility.js'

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

/**
 * The filing day as "September 29". Parsed from the date string, not a Date,
 * which would shift it a day west of UTC.
 */
export function filedOn(day) {
  const match = String(day ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  return `${MONTHS[Number(match[2]) - 1]} ${Number(match[3])}`
}

/** The site as the letter names it, or "your website" where the row holds none. */
function siteName(prospect) {
  return bareHost(prospect.website) ?? 'your website'
}

/** Same sender subject as the introduction and meeting letters. */
export const LAWSUIT_SUBJECT = `${BIO_NAME}, TaylorURL`

/** The case caption's name without the company form, or "your business". */
export function businessName(name) {
  return spokenName(name) || 'your business'
}

export function lawsuitOpener(prospect, where, shot, context = {}) {
  const site = siteName(prospect)
  const name = businessName(prospect.name)
  const day = filedOn(prospect.case_filed_on)
  const court = prospect.case_court ? courtPhrase(prospect.case_court) : null
  const filed = [
    `I saw the accessibility suit filed against ${name}`,
    court && court !== 'federal court' ? ` in ${court}` : '',
    day ? ` on ${day}` : '',
    '.',
  ].join('')
  return plainLetter(LAWSUIT_SUBJECT, [
    `${filed} Sorry you're dealing with that. A lot of small businesses are getting hit with these lately, and most had no idea their site was an issue.`,
    `Fixing the website side is what I do. I can get ${site} working with screen readers to the standard these cases ask for (WCAG 2.1 AA) and give you a written report your lawyer can hand over.`,
    `Want me to take a look at it? Just reply here, or call me at ${context.phone ?? BIO_PHONE}. (I'm not a lawyer, so this isn't legal advice, just the website part.)`,
  ])
}

export function lawsuitFollowUpOpener(prospect, where, shot, context = {}) {
  const site = siteName(prospect)
  return plainLetter(threaded(context, LAWSUIT_SUBJECT), [
    `Checking back on the website suit. If you haven't got someone fixing ${site} yet, I can look at it this week and tell you exactly what it'd take and what it'd cost.`,
    `Just reply here or call me at ${context.phone ?? BIO_PHONE}.`,
  ])
}
