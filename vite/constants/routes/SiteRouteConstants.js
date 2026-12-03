import { BLOG_POSTS, BLOG_SERIES_INDEX } from '../../../src/constants/blog/BlogPostConstants.js'
import { INDUSTRY_SLUGS } from '../../../src/constants/towns-and-trades/IndustryConstants.js'
import { INDUSTRY_DETAIL } from '../../../src/constants/towns-and-trades/IndustryDetailConstants.js'
import { AREAS } from '../../../src/constants/towns-and-trades/AreaConstants.js'
import { ALL_SERVICES } from '../../../src/constants/pages/ServiceConstants.js'
import { TOOLS_INDEX } from '../../../src/constants/pages/ToolConstants.js'
import { PORTFOLIO_STUDIES } from '../../../src/constants/portfolio/PortfolioStudyConstants.js'
import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import * as taylorwebsite from '../../../lib/constants/site/TaylorwebsiteRouteConstants.js'

// The one origin every generated file uses, so the second site never publishes the first site's canonical.
export const SITE_URL = SITE.origin

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/**
 * An article's date as midnight UTC, so builds in different time zones agree. Throws on a date it cannot read.
 *
 * @param {string} date - An article's `date`, e.g. `August 29, 2026`.
 * @returns {Date} Midnight UTC on that day.
 */
export function publishedAt(date) {
  const parts = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(date)
  const month = parts ? MONTHS.indexOf(parts[1]) : -1
  if (month < 0) throw new Error(`site-routes: "${date}" is not a date an article can carry`)
  return new Date(Date.UTC(Number(parts[3]), month, Number(parts[2])))
}

const SERIES_BY_SLUG = new Map(BLOG_SERIES_INDEX.map(series => [series.slug, series]))

// Read from the same lists the menu renders, so a new service needs no edit here.
const SERVICE_ROUTES = ALL_SERVICES.map(line => ({
  path: line.path,
  name: line.name,
  summary: line.summary,
  group: 'services',
  changefreq: 'monthly',
  priority: '0.8',
}))

// Routes with no data module, most important first. `group` is the llms.txt section; the build refuses a route without one.
const STUDIO_STATIC_ROUTES = [
  {
    path: '/',
    name: 'Home',
    summary: 'What TaylorURL builds and who it is for.',
    group: 'company',
    changefreq: 'weekly',
    priority: '1.0',
  },
  {
    path: '/live',
    name: 'Live',
    summary:
      'An assistant on hand day and night for questions about a build, and the way through to Trenton when the answer needs a person.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    path: '/start',
    name: 'Start a Project',
    summary:
      'Say what the business does and what the site has to do, and get a plan and a price for it.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.9',
  },
  {
    path: '/services',
    name: 'Services',
    summary: 'Every service TaylorURL sells, each with a page of its own.',
    group: 'services',
    changefreq: 'monthly',
    priority: '0.9',
  },
  ...SERVICE_ROUTES,
  {
    path: '/contact',
    name: 'Contact',
    summary: 'Phone, email, and a message form.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.9',
  },
  {
    path: '/about',
    name: 'About',
    summary: 'How TaylorURL started, how I work, and how a project runs from start to finish.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/process',
    name: 'Process',
    summary: 'How a project runs from the first call to launch.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    path: '/portfolio',
    name: 'Portfolio',
    summary: 'Every client site, and the case studies behind them.',
    group: 'work',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/industries',
    name: 'Industries',
    summary: 'Trade by trade: what a website has to do for each one.',
    group: 'industries',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/areas',
    name: 'Service Areas',
    summary: 'The towns these sites get built for.',
    group: 'areas',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/tools',
    name: 'Free Tools',
    summary: 'Tools that run in the browser, with no account and no fee.',
    group: 'tools',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/speed-check',
    name: 'Speed Check',
    summary: "Google's mobile PageSpeed reading of any address, with the band the score lands in.",
    group: 'tools',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/blog',
    name: 'Blog',
    summary: 'Articles on websites, search, speed, and running a business online.',
    group: 'articles',
    changefreq: 'weekly',
    priority: '0.8',
  },
  {
    path: '/faq',
    name: 'FAQ',
    summary: 'Common questions about cost, timelines, and ownership.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    path: '/console/status',
    name: 'System Status',
    summary: 'Live uptime for every site TaylorURL hosts.',
    group: 'standing',
    changefreq: 'always',
    priority: '0.3',
  },
  {
    path: '/privacy',
    name: 'Privacy Policy',
    summary: 'What the site collects, and what happens to it.',
    group: 'standing',
    changefreq: 'yearly',
    priority: '0.3',
  },
  {
    path: '/terms',
    name: 'Terms of Service',
    summary: 'The terms covering the site and the work.',
    group: 'standing',
    changefreq: 'yearly',
    priority: '0.3',
  },
]

// No `lastmod`: the data does not record when a study changes.
export const CASE_STUDY_ROUTES = PORTFOLIO_STUDIES.map(project => ({
  path: `/portfolio/${project.slug}`,
  name: project.name,
  summary: project.study.summary,
  group: 'work',
  changefreq: 'monthly',
  priority: '0.7',
}))

// `published` and `lastmod` come from one read, so the sitemap and feed never disagree on a date.
export const BLOG_ROUTES = BLOG_POSTS.map(post => {
  const published = publishedAt(post.date)
  return {
    path: `/blog/${post.slug}`,
    name: post.title,
    summary: post.excerpt,
    group: 'articles',
    topic: post.category,
    series: SERIES_BY_SLUG.get(post.series) || null,
    published,
    lastmod: published.toISOString().slice(0, 10),
    changefreq: 'monthly',
    priority: '0.6',
  }
})

// From the published index, so a named series with no articles yet gets no route. `lastmod` is its newest article.
export const BLOG_SERIES_ROUTES = BLOG_SERIES_INDEX.map(series => ({
  path: `/blog/series/${series.slug}`,
  name: series.name,
  summary: series.description,
  group: 'series',
  lastmod: publishedAt(series.posts[0].date).toISOString().slice(0, 10),
  changefreq: 'weekly',
  priority: '0.7',
}))

// Trade names live beside React icons, which plain Node cannot import, so slugs are title-cased here.
// Initialisms are spelled out below; `npm run check:llms` fails if a label no longer matches its slug.
const TRADE_SPELLINGS = { hvac: 'HVAC', seo: 'SEO' }

function tradeName(slug) {
  return (
    TRADE_SPELLINGS[slug] ||
    slug
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  )
}

// From the register of groups, so a trade with no group gets no route.
export const INDUSTRY_ROUTES = INDUSTRY_SLUGS.map(slug => ({
  path: `/industries/${slug}`,
  name: tradeName(slug),
  summary: INDUSTRY_DETAIL[slug]?.heroTitle ?? null,
  group: 'industries',
  changefreq: 'monthly',
  priority: '0.7',
}))

// In the order `/areas` lists the towns.
export const AREA_ROUTES = AREAS.map(area => ({
  path: `/areas/${area.slug}`,
  name: area.name,
  summary: area.profile?.search ?? area.profile?.lede ?? null,
  group: 'areas',
  changefreq: 'monthly',
  priority: '0.7',
}))

export const TOOL_ROUTES = TOOLS_INDEX.map(tool => ({
  path: tool.path,
  name: tool.name,
  summary: tool.summary,
  group: 'tools',
  changefreq: 'monthly',
  priority: '0.7',
}))

const STUDIO_SITEMAP_ROUTES = [
  ...STUDIO_STATIC_ROUTES,
  ...TOOL_ROUTES,
  ...INDUSTRY_ROUTES,
  ...AREA_ROUTES,
  ...CASE_STUDY_ROUTES,
  ...BLOG_SERIES_ROUTES,
  ...BLOG_ROUTES,
]

// Longer than the sitemap: nothing rewrites unknown paths to the shell, so any route not built is a 404 on reload.
// `/404` becomes the top-level 404.html Vercel serves, which gives a real 404 status.
const STUDIO_PRERENDER_ROUTES = [
  ...STUDIO_STATIC_ROUTES.map(route => route.path),
  '/license',
  // Console pages: noindex and blocked in robots.txt, so not in the sitemap (`/console/status` is public and is).
  '/console',
  '/console/vitals',
  '/console/inbox',
  '/console/calls',
  '/console/payments',
  '/console/admin',
  '/console/server',
  '/console/settings',
  // Noindex and not in the sitemap, but must load directly.
  '/login',
  '/welcome',
  '/unsubscribe',
  // One shell serves every proposal (the key is in the query string); noindex because each holds one client's prices.
  '/pay',
  '/forgot-password',
  '/reset-password',
  '/404',
  ...TOOL_ROUTES.map(route => route.path),
  ...INDUSTRY_ROUTES.map(route => route.path),
  ...AREA_ROUTES.map(route => route.path),
  ...CASE_STUDY_ROUTES.map(route => route.path),
  ...BLOG_SERIES_ROUTES.map(route => route.path),
  ...BLOG_ROUTES.map(route => route.path),
]

// The second site uses a written list, not a filter, so a new studio route family never leaks onto it.
// Export names are imported by five Vite plugins and six check scripts.
const SECOND_SITE = SITE.key === 'taylorwebsite'

export const STATIC_ROUTES = SECOND_SITE ? taylorwebsite.STATIC_ROUTES : STUDIO_STATIC_ROUTES

export const SITEMAP_ROUTES = SECOND_SITE ? taylorwebsite.STATIC_ROUTES : STUDIO_SITEMAP_ROUTES

export const PRERENDER_ROUTES = SECOND_SITE
  ? taylorwebsite.PRERENDER_ROUTES
  : STUDIO_PRERENDER_ROUTES
