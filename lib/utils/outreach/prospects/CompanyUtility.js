/**
 * Groups listings into companies (same phone, same own-site host, or same trade plus first two rare name words)
 * so a supplier filed under a contractor trade isn't scored as a one-person contractor.
 */

import { hostOf, platformOf } from './PlatformUtility.js'

/** A name word used by more listings than this is too common to join companies on ("Gulf Coast"). */
export const RARE_WORD_LISTINGS = 10

/** The 32-bit integer ceiling shows up as a placeholder, not a real phone number. */
const PLACEHOLDER_NUMBERS = new Set(['2147483647', '2147483648'])

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'by',
  'for',
  'in',
  'no',
  'of',
  'on',
  'the',
  'to',
  'co',
  'company',
  'corp',
  'corporation',
  'inc',
  'incorporated',
  'llc',
  'llp',
  'lp',
  'ltd',
  'pc',
  'pllc',
])

/** Order matters: an earlier industry wins over a later one. */
export const INDUSTRIES = Object.freeze([
  'concrete plant',
  'building supply',
  'wholesale supplier',
  'manufacturer',
])

export const INDUSTRY_LABELS = Object.freeze({
  'concrete plant': 'Supplier',
  'building supply': 'Supplier',
  'wholesale supplier': 'Wholesaler',
  manufacturer: 'Manufacturer',
})

export const GOOGLE_INDUSTRIES = Object.freeze({
  building_materials_store: 'building supply',
  building_materials_supplier: 'building supply',
  hardware_store: 'building supply',
  home_improvement_store: 'building supply',
  lumber_store: 'building supply',
  garden_center: 'building supply',
  concrete_supplier: 'concrete plant',
  concrete_contractor_supplier: 'concrete plant',
  wholesaler: 'wholesale supplier',
  wholesale_store: 'wholesale supplier',
  warehouse_store: 'wholesale supplier',
  supplier: 'wholesale supplier',
  distributor: 'wholesale supplier',
  manufacturer: 'manufacturer',
  factory: 'manufacturer',
})

const SUPPLY = /\b(supply|supplies|materials|aggregates?|ready ?mix|readymix|redi ?mix|redimix)\b/
const CONCRETE = /\b(concrete|cement|ready ?mix|readymix|redi ?mix|redimix)\b/
const READY_MIX = /\b(ready ?mix|readymix|redi ?mix|redimix)\b/
const WHOLESALE = /\b(wholesale|wholesalers?|distributors?|distributing)\b/
const MAKES = /\b(manufacturing|manufacturers?|mfg)\b|\bfabrication plant\b/

/**
 * Lowercase name words, dropping the branch after a spaced dash, store numbers, small words and legal suffixes.
 * @param {string|null} name
 * @returns {string[]}
 */
export function nameWords(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/\s+[-–—|:]\s+.*$/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(word => word && !STOP_WORDS.has(word) && !/^\d+$/.test(word))
}

function plainName(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
}

/**
 * Google's category first, then the name; null when neither says more than the trade.
 * @param {{name?: string, place_type?: string|null}} listing
 * @returns {string|null} One of `INDUSTRIES`.
 */
export function industryOf(listing) {
  const name = plainName(listing?.name)
  const google =
    GOOGLE_INDUSTRIES[
      String(listing?.place_type ?? '')
        .trim()
        .toLowerCase()
    ]
  if (google) return google === 'building supply' && CONCRETE.test(name) ? 'concrete plant' : google
  if (READY_MIX.test(name) || (SUPPLY.test(name) && CONCRETE.test(name))) return 'concrete plant'
  if (SUPPLY.test(name)) return 'building supply'
  if (WHOLESALE.test(name)) return 'wholesale supplier'
  if (MAKES.test(name)) return 'manufacturer'
  return null
}

function strongest(one, two) {
  if (!one) return two ?? null
  if (!two) return one
  return INDUSTRIES.indexOf(one) <= INDUSTRIES.indexOf(two) ? one : two
}

/**
 * Whether the address has a street number or suite (a storefront); null with no address.
 * @param {string|null} address
 * @returns {boolean|null}
 */
export function storefrontOf(address) {
  const parts = String(address ?? '')
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
  if (!parts.length) return null
  return parts.some(part => /^\d+[a-z]?\s+\S/i.test(part) || /\b(suite|ste|unit)\b/i.test(part))
}

/** A street-and-town key, or null with no street number. A new company's filing address is not a location. */
export function locationOf(listing) {
  if (listing?.source === 'new-business') return null
  const parts = String(listing?.address ?? '')
    .split(',')
    .map(part => part.trim().toLowerCase().replace(/\s+/g, ' '))
    .filter(Boolean)
  const street = parts.find(part => /^\d+[a-z]?\s+\S/.test(part))
  if (!street) return null
  const town = String(listing?.town ?? parts[parts.indexOf(street) + 1] ?? '')
    .trim()
    .toLowerCase()
  return `${street}|${town}`
}

function numberKey(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
  return ten.length === 10 && !PLACEHOLDER_NUMBERS.has(ten) ? ten : null
}

function ownHost(listing) {
  if (listing?.site_kind !== 'own' && listing?.source !== 'new-business') return null
  const host = hostOf(listing?.website)
  return host && !platformOf(host) ? host : null
}

function earlier(one, two) {
  if (!one) return two ?? null
  if (!two) return one
  return String(one) <= String(two) ? one : two
}

/**
 * @param {Array<{id: string, name?: string, phone?: string, website?: string,
 *   site_kind?: string, source?: string, trade?: string, address?: string,
 *   town?: string, place_type?: string, registered_on?: string,
 *   officer_count?: number}>} listings Every listing on the table.
 * @returns {Map<string, {listings: number, locations: number, industry: string|null,
 *   registeredOn: string|null, officers: number|null, numbers: string[]}>} By
 *   listing id; listings of one company share one object. `numbers` is every
 *   whole number its listings carry, ten digits each, in listing order.
 */
export function companiesOf(listings) {
  const words = listings.map(one => nameWords(one?.name))
  const used = new Map()
  for (const held of words) {
    for (const word of new Set(held)) used.set(word, (used.get(word) ?? 0) + 1)
  }

  const parent = listings.map((_, at) => at)
  const find = at => {
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]]
      at = parent[at]
    }
    return at
  }
  const seen = new Map()
  const join = (key, at) => {
    if (!key) return
    const first = seen.get(key)
    if (first === undefined) seen.set(key, at)
    else parent[find(at)] = find(first)
  }

  listings.forEach((one, at) => {
    const held = words[at]
    join(numberKey(one?.phone) && `phone:${numberKey(one.phone)}`, at)
    const host = ownHost(one)
    if (host && held[0]) join(`site:${host}|${held[0]}`, at)
    if (held.length >= 2 && one?.trade && (used.get(held[0]) ?? 0) <= RARE_WORD_LISTINGS) {
      join(`name:${String(one.trade).toLowerCase()}|${held[0]} ${held[1]}`, at)
    }
  })

  const groups = new Map()
  listings.forEach((one, at) => {
    const root = find(at)
    const group = groups.get(root) ?? {
      listings: 0,
      places: new Set(),
      locations: 1,
      industry: null,
      registeredOn: null,
      officers: null,
      numbers: new Set(),
      ids: [],
    }
    group.listings += 1
    group.ids.push(one?.id)
    const number = numberKey(one?.phone)
    if (number) group.numbers.add(number)
    const place = locationOf(one)
    if (place) group.places.add(place)
    group.industry = strongest(group.industry, industryOf(one))
    group.registeredOn = earlier(group.registeredOn, one?.registered_on ?? null)
    const officers = Number.isInteger(one?.officer_count) ? one.officer_count : null
    if (officers !== null) group.officers = Math.max(group.officers ?? 0, officers)
    groups.set(root, group)
  })

  const byId = new Map()
  for (const group of groups.values()) {
    const company = {
      listings: group.listings,
      locations: Math.max(1, group.places.size),
      industry: group.industry,
      registeredOn: group.registeredOn,
      officers: group.officers,
      numbers: [...group.numbers],
    }
    for (const id of group.ids) if (id) byId.set(id, company)
  }
  return byId
}

/** A one-listing company, for a row `companiesOf` hasn't grouped. */
export function companyOfOne(listing) {
  return {
    listings: 1,
    locations: 1,
    industry: industryOf(listing),
    registeredOn: listing?.registered_on ?? null,
    officers: Number.isInteger(listing?.officer_count) ? listing.officer_count : null,
    numbers: numberKey(listing?.phone) ? [numberKey(listing.phone)] : [],
  }
}
