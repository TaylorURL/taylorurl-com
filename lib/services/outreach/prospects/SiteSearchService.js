// A listing with no website field does not mean no site, so likely domains are checked before saying so.
// A domain counts only if its page carries the listing's phone, or its full name plus town.
import { hostOf, platformOf } from '../../../utils/outreach/prospects/PlatformUtility.js'

// Cheap early reject for parked and for-sale pages.
const PARKED = [
  'domain is for sale',
  'buy this domain',
  'parked free',
  'godaddy.com/domainsearch',
  'this domain may be for sale',
  'sedoparking',
  'hugedomains',
]

// Words that carry no identity: "Baytown Plumbing LLC" registers baytownplumbing.com.
const NOISE = new Set([
  'llc',
  'inc',
  'pllc',
  'pc',
  'co',
  'company',
  'corp',
  'incorporated',
  'the',
  'and',
  'of',
  'a',
])

const TLDS = ['com', 'net', 'org']

// Six candidates run in sequence inside one prospect's share of a two-minute job.
const FETCH_TIMEOUT_MS = 6000

// A named agent: some hosts refuse anonymous clients, which would read as "no site". Shared with the enricher.
export const USER_AGENT =
  'Mozilla/5.0 (compatible; TaylorURLOutreach/1.0; +https://www.taylorurl.com/contact)'

export function digitsOf(phone) {
  return String(phone ?? '')
    .replace(/\D/g, '')
    .slice(-10)
}

function nameWords(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word && !NOISE.has(word))
}

/**
 * Likely domains for a business: the full name joined, then without the town.
 * @param {string} name The business name.
 * @param {string} town The town the listing gives.
 * @returns {string[]} Hostnames, most likely first.
 */
function candidateDomains(name, town) {
  const words = nameWords(name)
  if (!words.length) return []
  const withoutTown = words.filter(word => word !== String(town ?? '').toLowerCase())
  const stems = [...new Set([words.join(''), withoutTown.join('')])].filter(
    stem => stem.length >= 4 && stem.length <= 40
  )
  return stems.flatMap(stem => TLDS.map(tld => `${stem}.${tld}`))
}

// The phone settles it. Without it, the name alone is not enough, since trade names repeat across the country,
// so the page must also carry the town.
function pageProves(html, { name, town, phone }) {
  const text = String(html ?? '').toLowerCase()
  if (!text) return false
  if (PARKED.some(mark => text.includes(mark))) return false

  const digits = digitsOf(phone)
  if (digits && text.replace(/\D/g, '').includes(digits)) return true

  const where = String(town ?? '')
    .toLowerCase()
    .trim()
  if (!where || !text.includes(where)) return false

  const words = nameWords(name)
  return words.length > 1 && words.every(word => text.includes(word))
}

/**
 * The site a business has that its listing does not mention, if any.
 *
 * @param {{ name: string, town?: string, phone?: string }} prospect The listing.
 * @param {(url: string) => Promise<Response>} [get] The fetch to use.
 * @returns {Promise<string|null>} The site's URL, or null when none is proved.
 */
export async function findSite(prospect, get = fetch) {
  for (const domain of candidateDomains(prospect.name, prospect.town)) {
    const url = `https://${domain}`
    let response
    try {
      response = await get(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': USER_AGENT },
      })
    } catch {
      continue
    }
    if (!response?.ok) continue

    // A redirect onto a platform means the site is a profile page, which the message already covers.
    const landed = hostOf(response.url || url)
    if (platformOf(landed)) continue

    const html = await response.text().catch(() => '')
    if (pageProves(html, prospect)) return response.url || url
  }
  return null
}
