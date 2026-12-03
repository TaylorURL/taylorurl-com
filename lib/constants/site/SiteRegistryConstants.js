import { LLMS_SECTIONS as TAYLORWEBSITE_LLMS_SECTIONS } from './TaylorwebsiteRouteConstants.js'

/**
 * One record per site this repo builds. Data only, no imports of node builtins and
 * no `process`: browser chunks, Vercel functions, vite.config.js and bare-node
 * scripts all load it. Every field on one record must exist on the other (null when
 * absent), or a page renders "undefined"; CurrentSiteConstants.test.js enforces it.
 */

/** The studio site. */
export const taylorurl = {
  key: 'taylorurl',

  // No trailing slash, so a path appends directly.
  origin: 'https://www.taylorurl.com',

  // The shared legal entity; taylor.website is the same company.
  brandName: 'TaylorURL LLC',
  shortName: 'TaylorURL',

  // A literal so the chrome can link across without importing the registry map,
  // which would pull both sites into each bundle. CrossLinkConstants.test.js checks the pair.
  siblingOrigin: 'https://taylor.website',

  supportEmail: 'trenton@taylorurl.com',
  salesEmail: 'trenton@taylorurl.com',

  phone: '(936) 391-1956',
  phoneHref: 'tel:+19363911956',

  // An area only: there is nowhere a visitor can be met, so no street line.
  location: 'Baytown, Texas',
  locationShort: 'Baytown, TX',

  // Registered mail box in Houston, not an office: printed only in the colophon.
  mailingAddress: '3120 Southwest Fwy Ste 101, PMB #841258, Houston, TX 77098-4520',

  logoAlt: 'TaylorURL, a web designer bringing customers to local businesses in Baytown, TX',

  footerBlurb:
    'Websites that bring customers to plumbers, barbers, restaurants, and contractors around ' +
    'Baytown, Houston, and the rest of Southeast Texas. I build the site and keep it working.',

  head: {
    homeTitle: 'Websites That Bring Customers In | Baytown, TX | TaylorURL',
    description:
      'A web designer in Baytown, TX bringing customers to shops, restaurants, trades, and pros around Houston. Custom sites built to get found on Google.',
    image: '/og.png',
    imageAlt:
      'Websites that bring customers to local businesses: design, build, hosting, and getting found on Google, for shops and trades around Baytown and Houston.',
  },

  // public/site.webmanifest description, filled in at build time.
  installDescription:
    'A web designer bringing customers to shops, restaurants, trades, and independent pros around Baytown and Houston.',

  // Both Vercel projects register every cron because vercel.json cannot be keyed
  // by site; exactly one record may say true.
  runsSchedules: true,

  // Error reporter grouping key; two sites sharing it would merge into one ticket.
  errorLabel: 'TaylorURL',

  // Controls both the feed autodiscovery link and whether feed.xml is written.
  blog: true,
  feedTitle: 'TaylorURL Blog',

  // Review and local-business structured data; the reputation belongs to this domain only.
  reviews: true,
  localSeo: true,

  // Also decides whether robots.txt lists the console's sign-in and password paths.
  console: true,

  // Per-site identifiers: sharing a collector key or Meta pixel across domains
  // mixes both sites' traffic and trains ad delivery on the wrong offer.
  analytics: true,
  analyticsSiteKey: 'sa_3f6a07135e29f39beffe158c4c89e40b',
  adTracking: true,
  gaId: 'G-SZGX8HZZMB',
  metaPixelId: '2209997659783641',

  // Ads conversion targets, stored as `<adsId>/<label>`, the shape `send_to` reads.
  // Labels are minted by the ad account and cannot be derived from the id.
  adsId: 'AW-18415746315',
  adsLeadSendTo: 'AW-18415746315/XIOACOPdlu8cEIv6p81E',
  adsCallSendTo: 'AW-18415746315/S-cNCPGMl-8cEIv6p81E',

  // null means the guide's built-in list.
  llmsSections: null,

  // null serves every endpoint; an empty array would serve none.
  apiAllowlist: null,

  llmsIntro:
    'TaylorURL LLC is Trenton Taylor, a web designer and developer in Baytown, Texas, ' +
    'bringing customers to local businesses around Baytown and Houston: shops, restaurants, ' +
    'trades, and independent pros. Trenton designs, builds, and looks after the site that ' +
    'does it. You get a price for your project after a short conversation about what it needs.',
  llmsContact: 'Baytown, TX. Call or text (936) 391-1956. Write to trenton@taylorurl.com.',
}

/**
 * The subsidiary: no portfolio, industries, service towns or local schema, because
 * the offer has no address and reaches anyone.
 */
export const taylorwebsite = {
  key: 'taylorwebsite',

  origin: 'https://taylor.website',

  brandName: 'TaylorURL LLC',
  shortName: 'Taylor',

  // See siblingOrigin on the studio record.
  siblingOrigin: 'https://www.taylorurl.com',

  supportEmail: 'trenton@taylorurl.com',
  salesEmail: 'trenton@taylorurl.com',

  phone: '(936) 391-1956',
  phoneHref: 'tel:+19363911956',

  // No locality: a LocalBusiness node naming a town would claim a limit that is not there.
  location: null,
  // Empty rather than a placeholder; a line naming nowhere reads worse than none.
  locationShort: '',

  // This site prints no address anywhere, so the colophon prints none either.
  mailingAddress: null,

  logoAlt: 'Taylor, software engineering, tracking repair, and outbound email',

  footerBlurb:
    'Custom software, conversion tracking repaired so the numbers report what actually ' +
    'happened, and outbound email run from a domain of your own.',

  head: {
    homeTitle: 'Software Engineering, Tracking Repair and Outbound | Taylor',
    description:
      'Custom software, conversion tracking that reports what it should, and done-for-you outbound, for companies anywhere. Priced in writing first.',
    // public/og.png shows the studio, so this site needs its own card; source is in brand/social/src/.
    image: '/og-taylorwebsite.png',
    imageAlt: 'Software engineering, conversion tracking repair, and done-for-you outbound email.',
  },

  installDescription:
    'Custom software, conversion tracking repair, and done-for-you outbound email, for companies anywhere.',

  runsSchedules: false,

  errorLabel: 'Taylor',

  // false also drops the feed link from the head and skips feed.xml.
  blog: false,
  feedTitle: null,

  reviews: false,
  localSeo: false,

  // false drops the console paths from robots.txt; this deployment 404s on them.
  console: false,

  // Off until this site has its own identifiers; the studio's must not be reused.
  // recordLead reports nothing when neither tag is present.
  analytics: false,
  analyticsSiteKey: null,
  adTracking: false,
  gaId: null,
  metaPixelId: null,

  // Null so leads are never filed against the studio's ad account.
  adsId: null,
  adsLeadSendTo: null,
  adsCallSendTo: null,

  // This site's own guide sections, kept beside its routes.
  llmsSections: TAYLORWEBSITE_LLMS_SECTIONS,

  // Only the enquiry form and the release check's version endpoint. Everything else
  // is off on purpose: nothing is sold, no console, outreach would share the studio's
  // sending reputation, PageSpeed endpoints would double the quota, and client
  // deployments call notify at taylorurl.com only.
  apiAllowlist: ['contact', 'version'],

  llmsIntro:
    'Taylor is Trenton Taylor, a software engineer who builds custom ' +
    'software to order, repairs conversion tracking so ad spend is measured against the ' +
    'leads that came in, and runs outbound email from a sending domain registered for the ' +
    'client. The work is done for companies anywhere and is quoted per project.',
  llmsContact: 'Write to trenton@taylorurl.com.',
}

/** The key a build falls back to when the environment names none. */
export const DEFAULT_SITE_KEY = 'taylorurl'

/**
 * Every legal value of the SITE variable. Written out rather than
 * `Object.keys(SITES)` so importers do not pull in the whole map;
 * CurrentSiteConstants.test.js keeps the two in step.
 */
export const SITE_KEYS = ['taylorurl', 'taylorwebsite']
