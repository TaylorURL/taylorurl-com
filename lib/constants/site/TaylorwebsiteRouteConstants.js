/**
 * Every page taylor.website publishes. Listed by hand, not filtered from the
 * studio's list, so a new studio route never leaks onto this domain. Same shape as
 * the studio's routes; the build refuses a route with neither `name` nor `summary`.
 */

export const STATIC_ROUTES = [
  {
    path: '/',
    name: 'Home',
    summary: 'Software engineering, conversion tracking repair, and done-for-you outbound.',
    group: 'company',
    changefreq: 'weekly',
    priority: '1.0',
  },
  {
    path: '/services',
    name: 'Services',
    summary: 'The three things this site sells, and what each one costs.',
    group: 'services',
    changefreq: 'monthly',
    priority: '0.9',
  },
  {
    path: '/services/software-engineering',
    name: 'Software Engineering',
    summary: 'Custom applications, integrations, automations and internal tools.',
    group: 'services',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/services/tracking-repair',
    name: 'Tracking Repair',
    summary:
      'Fixing conversion tracking that reports the wrong thing, so ad spend stops being wasted.',
    group: 'services',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/services/outbound',
    name: 'Outbound',
    summary: 'Done-for-you cold email, run from your own sending domain.',
    group: 'services',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/about',
    name: 'About',
    summary: 'Who does the work.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.6',
  },
  {
    path: '/contact',
    name: 'Contact',
    summary: 'Start a conversation about a project.',
    group: 'company',
    changefreq: 'monthly',
    priority: '0.9',
  },
  {
    path: '/privacy',
    name: 'Privacy',
    summary: 'What this site collects and what happens to it.',
    group: 'standing',
    changefreq: 'yearly',
    priority: '0.3',
  },
  {
    path: '/terms',
    name: 'Terms',
    summary: 'The terms the work is carried out under.',
    group: 'standing',
    changefreq: 'yearly',
    priority: '0.3',
  },
]

/**
 * Every path rendered to static HTML. Unknown paths are not rewritten to the
 * shell, so `/404` builds the 404.html Vercel serves to return a real 404.
 */
export const PRERENDER_ROUTES = [...STATIC_ROUTES.map(route => route.path), '/404']

/**
 * Every view this site mounts. Named by hand because a chunk is dropped only when
 * its `import()` sits in a branch the bundler can fold; SiteRegistryConstants.test.js
 * checks these against the pages. `NotFound` has no page of its own.
 */
export const VIEW_KEYS = [
  'Home',
  'About',
  'Services',
  'ServiceDetail',
  'Contact',
  'Privacy',
  'Terms',
  'NotFound',
]

/**
 * The llms.txt sections for this site, in order. Kept per site because the
 * plugin refuses a section that no page reaches.
 */
export const LLMS_SECTIONS = [
  {
    id: 'company',
    heading: 'About',
    line: 'Who does the work, how to reach them, and the terms it is carried out under.',
  },
  {
    id: 'services',
    heading: 'Services',
    line:
      'Three things: custom software built to order, conversion tracking repaired so ad spend ' +
      'is measured against what actually happened, and outbound email run from your own domain. ' +
      'Each has a page of its own.',
  },
  {
    id: 'standing',
    heading: 'Standing Pages',
    line: 'Privacy and terms.',
  },
]
