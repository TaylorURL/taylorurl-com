/**
 * Whether a new company has its own site yet. A newly registered domain only needs the name on the page;
 * a guessed domain also needs the town, zip or state, since someone else may have held the name for years.
 */

import { contactFor } from '../../../api/outreach/enrich.js'
import { hostOf, platformOf } from '../../utils/outreach/prospects/PlatformUtility.js'
import { USER_AGENT } from '../outreach/prospects/SiteSearchService.js'
import { nameWords } from '../../utils/new-business/FilingUtility.js'

const FETCH_TIMEOUT_MS = 6000

/** What a registrar's holding page or a parking service says about itself. */
const PARKED = [
  'domain is for sale',
  'buy this domain',
  'this domain may be for sale',
  'parked free',
  'parked domain',
  'sedoparking',
  'hugedomains',
  'godaddy.com/domainsearch',
  'domain has been registered',
  'is registered at namecheap',
  'future home of',
]

/** The endings a guess is tried under, in the order a Texas company picks them. */
const GUESSED = ['com', 'net', 'co']

/** The addresses to try for a company, matched ones first. */
export function candidatesFor(lead) {
  const matched = (lead.candidates ?? []).map(domain => ({ domain, matched: true }))
  const guessed = lead.slug
    ? GUESSED.map(tld => `${lead.slug}.${tld}`)
        .filter(domain => !matched.some(entry => entry.domain === domain))
        .map(domain => ({ domain, matched: false }))
    : []
  return [...matched, ...guessed]
}

/** The words that put a page in the company's place: its town, zip and state. */
function placeMarks(lead) {
  const marks = []
  if (lead.city) marks.push(String(lead.city).toLowerCase())
  if (lead.zip) marks.push(String(lead.zip).slice(0, 5))
  if (lead.state === 'TX') marks.push('texas', ' tx ')
  return marks.filter(Boolean)
}

/** Whether a page is the company's. A guessed address also needs a place mark: a guess lands on whoever held the name first. */
export function pageIsTheirs(html, lead, matched) {
  const text = ` ${String(html ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')} `
  if (text.trim().length < 200) return false
  if (PARKED.some(mark => text.includes(mark))) return false
  const words = nameWords(lead.name)
  if (!words.length || !words.every(word => text.includes(word))) return false
  if (matched) return true
  return placeMarks(lead).some(mark => text.includes(mark))
}

/** The first US phone number on a page, from a `tel:` link where there is one. */
export function phoneIn(html) {
  const page = String(html ?? '')
  const linked = page.match(/href=["']tel:([^"']+)["']/i)
  const raw = linked
    ? linked[1]
    : (page.replace(/<[^>]+>/g, ' ').match(/\(?\b[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/) ?? [])[0]
  const digits = String(raw ?? '')
    .replace(/\D/g, '')
    .replace(/^1(?=\d{10}$)/, '')
  return dialable(digits)
    ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    : null
}

/**
 * Whether ten digits can be a real US number. Rejects template placeholders like (123) 456-7890 and 555
 * numbers, which new sites show more often than real ones.
 */
export function dialable(digits) {
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) return false
  if (digits[1] === '9') return false
  if (/^(\d)\1{9}$/.test(digits)) return false
  if (digits.slice(3, 6) === '555') return false
  return !['1234567890', '2345678901'].includes(digits)
}

async function home(domain, get) {
  const url = `https://${domain}`
  try {
    const response = await get(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': USER_AGENT },
    })
    if (!response?.ok) return null
    const landed = response.url || url
    // A redirect onto a platform is somebody's profile page, not a site of their own.
    if (platformOf(hostOf(landed))) return null
    return { url: landed, html: await response.text().catch(() => '') }
  } catch {
    return null
  }
}

/**
 * The company's own site with the email and phone read off it, or nulls when none is found.
 *
 * @param {object} lead A `new_business_leads` row.
 * @param {(url: string, init?: object) => Promise<Response>} [get]
 * @returns {Promise<{website: string|null, found_by: string|null, email: string|null, email_source: string|null, phone: string|null}>}
 */
export async function checkLead(lead, get = fetch) {
  for (const { domain, matched } of candidatesFor(lead)) {
    const page = await home(domain, get)
    if (!page || !pageIsTheirs(page.html, lead, matched)) continue
    const contact = await contactFor(new URL(page.url), get).catch(() => null)
    return {
      website: page.url,
      found_by: matched ? 'new-domain' : 'guess',
      email: contact?.best?.email ?? null,
      email_source: contact?.best?.source ?? null,
      phone: phoneIn(page.html),
    }
  }
  return { website: null, found_by: null, email: null, email_source: null, phone: null }
}

/** Weeks after a company is formed that it is looked for. */
export const CHECK_WEEKS = [1, 3, 6, 10]

/** When a company is next looked for, or null after the last look. Weeks count from the formation date, not arrival. */
export function nextCheckAt(formedOn, now = new Date()) {
  const formed = formedOn ? new Date(`${formedOn}T12:00:00Z`).getTime() : now.getTime()
  for (const weeks of CHECK_WEEKS) {
    const at = formed + weeks * 7 * 24 * 60 * 60 * 1000
    if (at > now.getTime()) return new Date(at).toISOString()
  }
  return null
}
