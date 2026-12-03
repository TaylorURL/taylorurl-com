import { matchRoutes } from 'react-router-dom'

// Relative, not `@lib`: bare node check scripts read this file too and can't resolve aliases.
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { VIEW_KEYS as SECOND_SITE_VIEWS } from '../../../lib/constants/site/TaylorwebsiteRouteConstants.js'

/** The second site has no console or sign-in. The router and the nav bar both read this so they agree. */
export const HAS_ACCOUNTS = !IS_SECOND_SITE

/**
 * Data, so the browser entry can pass lazy() views and the prerender eager ones.
 * `key` is the view's file name under `@views`. `account: true` routes are dropped
 * on a build without accounts.
 */
const ALL_ROUTES = [
  { key: 'Home', index: true },
  { key: 'About', path: 'about' },
  { key: 'Services', path: 'services' },
  { key: 'ServiceDetail', path: 'services/:service' },
  // A static path outranks `services/:service` whatever the order.
  { key: 'BusinessEmail', path: 'services/business-email' },
  { key: 'ServiceSEO', path: 'services/seo' },
  { key: 'MobileApps', path: 'services/mobile-apps' },
  { key: 'OnlineTools', path: 'services/online-tools' },
  { key: 'Contact', path: 'contact' },
  { key: 'Start', path: 'start' },
  { key: 'Privacy', path: 'privacy' },
  { key: 'Terms', path: 'terms' },
  { key: 'License', path: 'license' },
  { key: 'Process', path: 'process' },
  { key: 'Portfolio', path: 'portfolio' },
  // Which detail slugs exist comes from the data (see vite/constants/routes/SiteRouteConstants.js).
  { key: 'Industries', path: 'industries' },
  { key: 'Industry', path: 'industries/:slug' },
  { key: 'Areas', path: 'areas' },
  { key: 'Area', path: 'areas/:slug' },
  { key: 'CaseStudy', path: 'portfolio/:slug' },
  { key: 'Tools', path: 'tools' },
  { key: 'SpeedCheck', path: 'speed-check' },
  { key: 'ToolPage', path: 'tools/:slug' },
  { key: 'Blog', path: 'blog' },
  { key: 'BlogSeries', path: 'blog/series/:slug' },
  { key: 'BlogPost', path: 'blog/:slug' },
  { key: 'FAQ', path: 'faq' },
  { key: 'Live', path: 'live' },
  { key: 'Login', path: 'login', session: true, account: true },
  // Where a paid checkout returns; the payment opens the account.
  { key: 'Welcome', path: 'welcome', session: true, account: true },
  // Proposal QR landing page. One client's prices: keep it noindex and out of the sitemap.
  { key: 'Pay', path: 'pay', account: true },
  // Not account-only: api/lead-unsubscribe.js and api/outreach/unsubscribe.js redirect
  // here, and an unsubscribe link must never 404.
  { key: 'Unsubscribe', path: 'unsubscribe' },
  { key: 'ForgotPassword', path: 'forgot-password', account: true },
  { key: 'ResetPassword', path: 'reset-password', account: true },
  // Status is public and in the sitemap; the other console pages are not.
  {
    key: 'Console',
    path: 'console',
    session: true,
    account: true,
    children: [
      { key: 'ConsoleOverview', index: true },
      { key: 'ConsoleVitals', path: 'vitals' },
      { key: 'ConsoleStatus', path: 'status' },
      { key: 'ConsoleInbox', path: 'inbox' },
      { key: 'ConsoleCalls', path: 'calls' },
      { key: 'ConsolePayments', path: 'payments' },
      { key: 'ConsoleAdmin', path: 'admin' },
      { key: 'ConsoleServer', path: 'server' },
      { key: 'ConsoleSettings', path: 'settings' },
    ],
  },
  { key: 'NotFound', path: '*' },
]

const omitted = route => route.account && !HAS_ACCOUNTS

/** The second site mounts only the pages it lists, so new studio routes never reach it by default. */
const mounted = route =>
  !omitted(route) && (!IS_SECOND_SITE || SECOND_SITE_VIEWS.includes(route.key))

/**
 * The `!IS_SECOND_SITE` check is redundant today but stops a future third site
 * with accounts from mounting the studio's full table.
 */
export const ROUTE_DEFINITIONS =
  HAS_ACCOUNTS && !IS_SECOND_SITE ? ALL_ROUTES : ALL_ROUTES.filter(mounted)

/** Built from ROUTE_DEFINITIONS so the prerender can find a route's stylesheets without drifting from the router. */
const MATCH_TREE = [
  {
    path: '/',
    children: ROUTE_DEFINITIONS.map(({ key, index, path, children }) => ({
      key,
      index,
      path,
      children: children?.map(child => ({ key: child.key, index: child.index, path: child.path })),
    })),
  },
]

/**
 * @param {string} pathname - Route path, e.g. `/console/status`.
 * @returns {string[]} Keys of every view the path mounts, outermost first.
 */
export function matchViewKeys(pathname) {
  return (matchRoutes(MATCH_TREE, pathname) || []).map(match => match.route.key).filter(Boolean)
}
