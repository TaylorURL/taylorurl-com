import { sourceLabel } from '../analytics/SourceUtility.js'

/**
 * Live visitors grouped by site, page, source and campaign, busiest first, then most recent arrival.
 * Scope comes from `siteIds` (empty means every site), not the window's rows, which empty on every window change.
 */
export function visitorGroups(liveSites, siteIds) {
  const held = siteIds.length ? new Set(siteIds) : null
  const groups = new Map()
  for (const entry of liveSites) {
    if (held && !held.has(entry.site_id)) continue
    for (const one of entry.visitors || []) {
      const path = one.path || '/'
      const source = sourceLabel(one.source)
      const campaign = one.campaign || null
      const key = [entry.site_id, path, source, campaign ?? ''].join('\n')
      const group = groups.get(key) ?? {
        key,
        site: entry.name,
        path,
        source,
        campaign,
        n: 0,
        latest: 0,
      }
      group.n += 1
      group.latest = Math.max(group.latest, Date.parse(one.started_at ?? '') || 0)
      groups.set(key, group)
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.n - a.n || b.latest - a.latest || a.key.localeCompare(b.key)
  )
}
