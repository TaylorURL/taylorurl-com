import { SERVICE_LINES as TAYLORWEBSITE_LINES } from '../taylorwebsite/TaylorwebsiteServiceConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { withPath, bySlug } from '../../utils/services/ServiceListUtility.js'

// The menu, the services page and the sitemap all read only these lists, so they cannot drift.
// `slug` is both the `/services#<slug>` anchor and the last segment of the service page.
const LINES = [
  {
    slug: 'new-website',
    name: 'Custom Website Design',
    summary: 'Designed from scratch around your business.',
  },
  {
    slug: 'redesign',
    name: 'Website Redesign',
    summary: 'If your site stopped bringing in work, I rebuild it from the ground up.',
  },
]

const INCLUDED = [
  {
    slug: 'online-tools',
    name: 'Booking and Online Ordering',
    summary: 'Take appointments, orders, and payment on your site. It’s part of the build.',
  },
  {
    slug: 'business-email',
    name: 'Company Email',
    summary:
      'Email at your own domain, set up with the site. The provider bills you for the mailboxes.',
  },
  {
    slug: 'ad-tracking',
    name: 'Ad Tracking Setup',
    summary: 'I install the Meta Pixel, Google Ads tag, and analytics with the site.',
  },
  {
    slug: 'seo',
    name: 'SEO and Google Rankings',
    summary: 'I work on your search results every month, and it’s included in the monthly.',
  },
  {
    slug: 'care',
    name: 'Hosting and Care',
    summary: 'Hosting, security, backups, and changes any time, all included in the monthly.',
  },
]

const SOFTWARE = [
  {
    slug: 'mobile-apps',
    name: 'Mobile Apps',
    summary: 'An app on both stores, quoted as its own project.',
  },
  {
    slug: 'desktop-apps',
    name: 'Desktop Apps',
    summary: 'Software for Windows and Mac, built around how the shop works.',
  },
  {
    slug: 'automation',
    name: 'Business Automation',
    summary: 'Software that does the work you still do by hand.',
  },
  {
    slug: 'ai-integration',
    name: 'AI Integration',
    summary:
      'I set up AI around your business to manage email or take repetitive work off your team.',
  },
]

/**
 * Branches on the build-time literal so the other site's copy is dropped from the bundle.
 * The studio lists are built inside the branch: a top-level const with `.map()` is kept by the bundler even when unused.
 */
export const SERVICE_LINES = IS_SECOND_SITE ? TAYLORWEBSITE_LINES : withPath(LINES)

/** What comes with every site. Empty on the subsidiary. */
export const INCLUDED_SERVICES = IS_SECOND_SITE ? [] : withPath(INCLUDED)

/** The software quoted as its own project. Empty on the subsidiary. */
export const SOFTWARE_SERVICES = IS_SECOND_SITE ? [] : withPath(SOFTWARE)

/** AI integration is left to the extras: it goes into something the business already has. */
const START_MAIN_SLUGS = ['new-website', 'redesign', 'mobile-apps', 'desktop-apps', 'automation']
const START_ADD_ON_SLUGS = [
  'online-tools',
  'business-email',
  'ad-tracking',
  'seo',
  'care',
  'ai-integration',
]

/** The services the Start page lets a sender pick one of. */
export const START_SERVICES = IS_SECOND_SITE
  ? SERVICE_LINES
  : bySlug([...SERVICE_LINES, ...SOFTWARE_SERVICES], START_MAIN_SLUGS)

/** The extras the Start page lets a sender tick. Empty on the subsidiary. */
export const START_ADD_ONS = IS_SECOND_SITE
  ? []
  : bySlug([...INCLUDED_SERVICES, ...SOFTWARE_SERVICES], START_ADD_ON_SLUGS)

/** Every service, in the order the menu and the index read them. */
export const ALL_SERVICES = [...SERVICE_LINES, ...INCLUDED_SERVICES, ...SOFTWARE_SERVICES]
