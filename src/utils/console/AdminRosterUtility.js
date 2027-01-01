import { siteName } from './SiteNameUtility.js'

const holds = (needle, ...words) =>
  words.some(word =>
    String(word || '')
      .toLowerCase()
      .includes(needle)
  )

export function personMatches(person, query) {
  return holds(query.trim().toLowerCase(), person.full_name, person.email)
}

export function siteMatches(site, query) {
  return holds(
    query.trim().toLowerCase(),
    site.name,
    siteName(site.name),
    site.owner?.full_name,
    site.owner?.email
  )
}

export const personName = person => person.full_name || person.email
