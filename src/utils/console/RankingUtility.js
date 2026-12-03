import { sourceLabel } from '../analytics/SourceUtility.js'

// Rankings count people, so no page exceeds the Visitors figure. Rows from collectors
// without `visitors` fall back to pageviews/sessions.

export const LISTED = 8

export function pageVisitors(page) {
  return page?.visitors ?? page?.pageviews ?? 0
}

export function topPages(pages, listed = LISTED) {
  return [...(pages || [])]
    .sort(
      (a, b) =>
        pageVisitors(b) - pageVisitors(a) ||
        (b.pageviews || 0) - (a.pageviews || 0) ||
        String(a.path).localeCompare(String(b.path))
    )
    .slice(0, listed)
}

// Spellings of one host merge under the shown name; each person is filed under one host, so none is counted twice.
export function bySource(referrers, listed = LISTED) {
  const merged = new Map()
  for (const row of referrers || []) {
    const name = sourceLabel(row.source)
    merged.set(name, (merged.get(name) || 0) + (row.visitors ?? row.sessions ?? 0))
  }
  return [...merged]
    .map(([name, visitors]) => ({ name, visitors }))
    .sort((a, b) => b.visitors - a.visitors || a.name.localeCompare(b.name))
    .slice(0, listed)
}
