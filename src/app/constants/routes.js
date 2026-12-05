import { matchRoutes } from 'react-router-dom'

/**
 * Routes are data so the two entry points can load views differently: the
 * browser entry passes lazy() views for code splitting, the prerender entry
 * passes eager ones because static rendering can't await. Each `key` is the
 * view's file name under `@views`.
 */
export const ROUTE_DEFINITIONS = [
  { key: 'Home', index: true },
  { key: 'About', path: 'about' },
  { key: 'Services', path: 'services' },
  // Each service line's own page. One view answers for all four, from the
  // content held against the slug in the path.
  { key: 'ServiceDetail', path: 'services/:service' },
  // The two services that are not one of the four lines. A static path outranks
  // a parameterized one however they are ordered, so both reach their own view
  // rather than the one above.
  { key: 'BusinessEmail', path: 'services/business-email' },
  { key: 'ServiceSeo', path: 'services/seo' },
  // The price, on a page of its own rather than only at the end of the
  // configurator.
  { key: 'Pricing', path: 'pricing' },
  { key: 'Contact', path: 'contact' },
  // The configurator every Start a Project button opens: one page that fills
  // in around the trade a visitor picks and finishes on the three ways to
  // start.
  { key: 'Start', path: 'start' },
  { key: 'Privacy', path: 'privacy' },
  { key: 'Terms', path: 'terms' },
  { key: 'License', path: 'license' },
  { key: 'Process', path: 'process' },
  { key: 'Portfolio', path: 'portfolio' },
  // The two landing families, and the destinations the navigation's panels
  // point at. Both are built entirely from `@data/trades`, `@data/portfolio`
  // and the town list, so which detail routes exist is decided by the data
  // rather than restated here (see vite/site-routes.js).
  { key: 'Industries', path: 'industries' },
  { key: 'Industry', path: 'industries/:slug' },
  { key: 'Areas', path: 'areas' },
  { key: 'Area', path: 'areas/:slug' },
  // One case study per portfolio entry that carries one. Which slugs exist is
  // decided by `@data/portfolio`, so a new client arrives with its page from
  // the same object that puts it on the index.
  { key: 'CaseStudy', path: 'portfolio/:slug' },
  // The free tools. One view answers for all of them, from the entry held
  // against the slug in the path, the way the service pages do.
  { key: 'Tools', path: 'tools' },
  // The speed check. It takes an address and an email and answers with the
  // reading, so it sits beside the tools rather than inside them: the tools
  // index renders one view from a registry entry and this one has an endpoint
  // and a form of its own.
  { key: 'SpeedCheck', path: 'speed-check' },
  { key: 'ToolPage', path: 'tools/:slug' },
  { key: 'Blog', path: 'blog' },
  { key: 'BlogSeries', path: 'blog/series/:slug' },
  { key: 'BlogPost', path: 'blog/:slug' },
  // The newsletter archive. Issues live in the database rather than in a data
  // module, so which detail routes exist is decided at build time by the same
  // query the page makes (see vite/site-routes.js).
  { key: 'Notes', path: 'notes' },
  { key: 'NotesIssue', path: 'notes/:slug' },
  { key: 'Faq', path: 'faq' },
  // The assistant's own page. The widget itself is mounted in the layout and
  // reaches every route; this is where it is introduced and where it opens on
  // arrival.
  { key: 'Live', path: 'live' },
  { key: 'Login', path: 'login', session: true },
  { key: 'Signup', path: 'signup', session: true },
  // The two pages a newsletter link opens. Each reads the token in its query
  // string, acts on it and reports; both are noindex and out of the sitemap.
  { key: 'ConfirmSubscription', path: 'subscribe/confirm' },
  { key: 'Unsubscribe', path: 'unsubscribe' },
  // The two halves of a password reset: the page that asks for the link, and
  // the page the link lands on. Both are noindex, like the rest of the account
  // screens.
  { key: 'ForgotPassword', path: 'forgot-password' },
  { key: 'ResetPassword', path: 'reset-password' },
  // The console and its sections. Every one is its own URL, so the sidebar is
  // navigation a person can bookmark and come back to rather than a tab strip
  // hiding state. Status is the public one and is in the sitemap; the rest ask
  // for an account and are not.
  {
    key: 'Console',
    path: 'console',
    session: true,
    children: [
      { key: 'ConsoleOverview', index: true },
      { key: 'ConsoleProject', path: 'project' },
      { key: 'ConsoleLive', path: 'live' },
      { key: 'ConsoleSites', path: 'sites' },
      { key: 'ConsolePages', path: 'pages' },
      { key: 'ConsoleSources', path: 'sources' },
      { key: 'ConsoleVisitors', path: 'visitors' },
      { key: 'ConsoleVitals', path: 'vitals' },
      { key: 'ConsoleAudience', path: 'audience' },
      { key: 'ConsoleOutreach', path: 'outreach' },
      { key: 'ConsoleNewsletter', path: 'newsletter' },
      { key: 'ConsoleMail', path: 'mail' },
      { key: 'ConsoleSettings', path: 'settings' },
      { key: 'ConsoleBuilds', path: 'builds' },
      { key: 'ConsoleAdmin', path: 'admin' },
      { key: 'ConsoleStatus', path: 'status' },
    ],
  },
  { key: 'NotFound', path: '*' },
]

/*
 * The same definitions in the shape react-router matches against, so a URL can
 * be resolved to the views it renders without rendering anything. The prerender
 * uses it to work out which stylesheets a route's HTML needs in its <head>;
 * deriving it here rather than restating the paths keeps it from drifting from
 * what the Routes above actually mount.
 */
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
