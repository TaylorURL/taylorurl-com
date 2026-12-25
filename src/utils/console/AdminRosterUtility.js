export function personMatches(person, query) {
  const needle = query.toLowerCase()
  return (
    (person.full_name || '').toLowerCase().includes(needle) ||
    (person.email || '').toLowerCase().includes(needle)
  )
}

export function siteMatches(site, query) {
  const needle = query.toLowerCase()
  return (
    site.name.toLowerCase().includes(needle) ||
    (site.owner?.full_name || '').toLowerCase().includes(needle) ||
    (site.owner?.email || '').toLowerCase().includes(needle)
  )
}

export function nothing(whole, kind) {
  return whole.length ? 'Nothing matches.' : `No ${kind} yet.`
}
