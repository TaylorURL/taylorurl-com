import { SERIES, SERIES_REST } from '../../constants/console/ConsoleTokenConstants.js'

const WEEKS = 12

const sum = list => list.reduce((total, value) => total + value, 0)

function weekName(bucket) {
  return new Date(bucket).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  })
}

/**
 * Twelve weeks ending today from the daily pages per site, with the busiest sites named and the
 * rest together. Null until there is a day to draw.
 */
export function weeksOf(sites) {
  const held = (sites || []).filter(site => site.series?.length)
  if (!held.length) return null
  const days = held[0].series.slice(-WEEKS * 7)
  const ranked = held
    .map(site => ({
      site,
      total: sum(site.series.slice(-WEEKS * 7).map(day => day.pageviews || 0)),
    }))
    .sort((a, b) => b.total - a.total || a.site.name.localeCompare(b.site.name))
  const named = ranked.slice(0, SERIES.length)
  const rest = ranked.slice(SERIES.length)
  const weekly = site =>
    Array.from({ length: Math.floor(days.length / 7) }, (_, week) =>
      sum(
        site.series
          .slice(-days.length)
          .slice(week * 7, week * 7 + 7)
          .map(day => day.pageviews || 0)
      )
    )
  const columns = named.map(one => weekly(one.site))
  const others = rest.map(one => weekly(one.site))
  const series = named.map((one, at) => ({
    key: one.site.site_id,
    host: one.site.name,
    color: SERIES[at].color,
  }))
  if (rest.length) {
    series.push({ key: 'rest', rest: rest.length, color: SERIES_REST.color })
  }
  const weeks = Array.from({ length: Math.floor(days.length / 7) }, (_, week) => {
    const parts = columns.map(column => column[week])
    if (rest.length) parts.push(sum(others.map(column => column[week])))
    return {
      key: days[week * 7].bucket,
      name: `Week of ${weekName(days[week * 7].bucket)}`,
      total: sum(parts),
      parts,
    }
  })
  return { series, weeks }
}

/** The colour and ink a site's bar takes, so it matches its slice of the twelve weeks. */
export function siteColor(weeks, siteId) {
  const at = weeks?.series.findIndex(one => one.key === siteId) ?? -1
  return SERIES[at] ?? SERIES_REST
}

/**
 * Pages opened in the last `days` full days less the same stretch before it, or null where the
 * record is too short to compare. Today is left out of both, because it is not over.
 */
export function pagesChange(sites, days) {
  const held = (sites || []).filter(site => site.series?.length > days * 2)
  if (!held.length) return null
  const stretch = (from, to) =>
    sum(held.flatMap(site => site.series.slice(from, to).map(day => day.pageviews || 0)))
  const now = stretch(-days - 1, -1)
  const before = stretch(-days * 2 - 1, -days - 1)
  return before ? now - before : null
}
