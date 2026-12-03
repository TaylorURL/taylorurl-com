/**
 * Whether a business sells websites, apps or marketing, so the call list never pitches a competitor.
 * Loose words only count on rows with no trade (state filings); a map listing's trade outranks them.
 */

import { UNSELLABLE } from 'chainwork/core/prospects/exclusions.js'
import { hostOf } from './PlatformUtility.js'

export const COMPETITOR_REASON =
  'the business sells websites or marketing, the same work the studio sells'

/** Same agency rule the email pipeline uses. */
export const AGENCY_TERMS = Object.freeze(
  UNSELLABLE.find(rule => rule.reason.startsWith('competitor'))?.terms ?? []
)

export const WORK_TERMS = Object.freeze([
  'web',
  'website',
  'websites',
  'webdesign',
  'webdev',
  'webmaster',
  'app development',
  'app developer',
  'app developers',
  'software development',
  'software developer',
  'software developers',
  'software solutions',
  'software company',
  'marketing group',
  'marketing solutions',
  'marketing services',
  'marketing company',
  'marketing consultant',
  'marketing consultants',
  'marketing consulting',
  'marketing studio',
  'marketing strategies',
  'social media marketing',
  'social media management',
  'social media agency',
  'media agency',
  'digital media',
  'digital solutions',
  'digital studio',
  'digital services',
  'digital strategies',
  'creative strategies',
  'creative studio',
  'creative studios',
  'creative marketing',
  'creative media',
  'brand studio',
  'branding studio',
  'google ads',
  'pay per click',
  'ppc',
  'lead generation',
])

export const HOST_SIGNS = Object.freeze([
  'webdesign',
  'webdevelop',
  'websitedesign',
  'webagency',
  'websolutions',
  'webstudio',
  'digitalmarketing',
  'marketingagency',
  'seoagency',
  'seoservices',
  'socialmediamarketing',
])

export const FILING_WORDS = Object.freeze([
  'marketing',
  'software',
  'advertising',
  'branding',
  'ads',
])

export const FILING_ENDINGS = Object.freeze(['digital', 'media'])

const COMPANY_WORDS = new Set([
  'llc',
  'inc',
  'co',
  'company',
  'corp',
  'corporation',
  'ltd',
  'pllc',
  'lp',
  'llp',
  'group',
  'agency',
  'solutions',
  'studio',
  'studios',
  'services',
  'the',
])

/** Padded with spaces so a term only matches whole words. */
function spaced(value) {
  return ` ${String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `
}

const named = (text, terms) => terms.some(term => text.includes(spaced(term)))

function lastWord(name) {
  const words = spaced(name).trim().split(' ').filter(Boolean)
  while (words.length > 1 && COMPANY_WORDS.has(words.at(-1))) words.pop()
  return words.at(-1) ?? ''
}

/**
 * @param {{ name?: string|null, trade?: string|null, website?: string|null }} prospect
 * @returns {boolean}
 */
export function isCompetitor(prospect) {
  if (!prospect) return false
  const text = `${spaced(prospect.name)}${spaced(prospect.trade)}`
  if (named(text, AGENCY_TERMS) || named(text, WORK_TERMS)) return true

  const host = String(hostOf(prospect.website) ?? '').replace(/[^a-z0-9]+/g, '')
  if (host && HOST_SIGNS.some(sign => host.includes(sign))) return true

  if (String(prospect.trade ?? '').trim()) return false
  return (
    named(spaced(prospect.name), FILING_WORDS) || FILING_ENDINGS.includes(lastWord(prospect.name))
  )
}
