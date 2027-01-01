import {
  LEGAL_LINKS,
  NAV_GROUPS,
  PRIMARY_LINKS,
} from '../../constants/navigation/NavigationConstants.js'
import { AREAS } from '../../constants/towns-and-trades/AreaConstants.js'
import { BLOG_POSTS, BLOG_SERIES_INDEX } from '../../constants/blog/BlogPostConstants.js'
import { PORTFOLIO_STUDIES } from '../../constants/portfolio/PortfolioStudyConstants.js'
import { TRADES } from '../../constants/towns-and-trades/TradeConstants.js'

// A small boost per kind of page: enough to break a tie, too small to beat a page with the word in its name.
const WEIGHT = {
  section: 14,
  service: 12,
  tool: 12,
  industry: 8,
  work: 6,
  series: 4,
  area: 3,
  article: 0,
  legal: 0,
}

const SECTION = {
  service: 'Services',
  tool: 'Tools',
  industry: 'Industries',
  work: 'Work',
  series: 'Resources',
  area: 'Areas',
  article: 'Blog',
  legal: 'Legal',
}

// The route slug is often not the page title, but visitors type it.
const slugOf = to => (to ? to.split('/').filter(Boolean).pop() || '' : '')

export const entry = (kind, { to, href, label, summary, keywords, mark, section }) => ({
  id: to || href,
  kind,
  section: section || SECTION[kind] || 'Pages',
  label,
  slug: slugOf(to),
  summary: summary || '',
  keywords: (keywords || []).filter(Boolean),
  to,
  href,
  mark,
  weight: WEIGHT[kind] ?? 0,
})

// Read off the route, not the group, so a page listed in two groups is one kind.
export const kindOfRoute = to => {
  if (!to) return 'section'
  if (to.startsWith('/services/')) return 'service'
  if (to.startsWith('/tools/')) return 'tool'
  if (to.startsWith('/industries/')) return 'industry'
  if (to.startsWith('/portfolio/')) return 'work'
  return 'section'
}

// First, because these use the site's own wording; later sources only fill blanks.
export const fromNavigation = () =>
  NAV_GROUPS.flatMap(group => {
    const rows = [...(group.feature ? [group.feature] : []), ...group.items]
    return rows.map(row =>
      entry(row.href ? 'section' : kindOfRoute(row.to), {
        to: row.to,
        href: row.href,
        label: row.label,
        summary: row.summary,
        mark: row.mark,
        section: group.label,
      })
    )
  })

// Trades have no summary, so their site needs become the search words.
export const fromTrades = () =>
  TRADES.map(trade =>
    entry('industry', {
      to: `/industries/${trade.id}`,
      label: trade.name,
      keywords: trade.needs,
      mark: trade.mark,
    })
  )

export const fromPortfolio = () =>
  PORTFOLIO_STUDIES.map(project =>
    entry('work', {
      to: `/portfolio/${project.slug}`,
      label: project.name,
      summary: project.study?.summary || project.description,
      keywords: [project.tagline, project.study?.sector, project.location, project.town],
    })
  )

// Towns are not in the bar, so search is the only direct way to a town page.
export const fromAreas = () =>
  AREAS.map(area =>
    entry('area', {
      to: `/areas/${area.slug}`,
      label: area.name,
      summary: area.profile?.search || area.profile?.lede,
      keywords: [area.profile?.client],
    })
  )

export const fromBlog = () => [
  ...BLOG_SERIES_INDEX.map(series =>
    entry('series', {
      to: `/blog/series/${series.slug}`,
      label: series.name,
      summary: series.tagline,
      keywords: [series.description],
    })
  ),
  ...BLOG_POSTS.map(post =>
    entry('article', {
      to: `/blog/${post.slug}`,
      label: post.title,
      summary: post.excerpt,
      keywords: [post.category],
    })
  ),
]

export const fromFooter = () => [
  ...PRIMARY_LINKS.map(link => entry(kindOfRoute(link.to), { to: link.to, label: link.label })),
  ...LEGAL_LINKS.map(link => entry('legal', { to: link.to, label: link.label })),
]

// One row per route; the first wording wins, later sources only fill blanks.
export const merge = candidates => {
  const byRoute = new Map()
  for (const candidate of candidates) {
    if (!candidate.id || !candidate.label) continue
    const held = byRoute.get(candidate.id)
    if (!held) {
      byRoute.set(candidate.id, candidate)
      continue
    }
    held.summary ||= candidate.summary
    held.mark ||= candidate.mark
    held.keywords = [...held.keywords, ...candidate.keywords]
    held.weight = Math.max(held.weight, candidate.weight)
  }
  return [...byRoute.values()]
}
