import { IS_SECOND_SITE, SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { STATIC_ROUTES as SECOND_SITE_ROUTES } from '../../../lib/constants/site/TaylorwebsiteRouteConstants.js'
import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import {
  INCLUDED_SERVICES,
  SERVICE_LINES,
  SOFTWARE_SERVICES,
} from '@constants/pages/ServiceConstants'
import { SERVICE_MARKS } from '@constants/pages/ServiceMarkConstants'
import { MarkFacebook } from '@components/marks/MarkFacebook'
import { MarkInstagram } from '@components/marks/MarkInstagram'
import { REVIEW_SOURCE_MARKS } from '@constants/reputation/ReviewSourceMarkConstants'
import { SERIES_MARKS } from '@constants/marks/SeriesMarkConstants'
import { FACEBOOK_PAGE_URL } from '@constants/reputation/FacebookConstants'
import { reviewSource, reviewSourcesWith } from '@constants/reputation/ReviewConstants'
import { TOOLS_INDEX } from '@constants/pages/ToolConstants'
import { BLOG_SERIES } from '@constants/blog/BlogSeriesConstants'
import { MarkArea } from '@components/marks/MarkArea'
import { MarkCanvass } from '@components/marks/MarkCanvass'
import { MarkCurve } from '@components/marks/MarkCurve'
import { MarkFrame } from '@components/marks/MarkFrame'
import { MarkIndex } from '@components/marks/MarkIndex'
import { MarkNow } from '@components/marks/MarkNow'
import { MarkPage } from '@components/marks/MarkPage'
import { MarkPanel } from '@components/marks/MarkPanel'
import { MarkPulse } from '@components/marks/MarkPulse'
import { MarkQuery } from '@components/marks/MarkQuery'
import { MarkGauge } from '@components/marks/MarkGauge'
import { MarkScan } from '@components/marks/MarkScan'
import { MarkSquare } from '@components/marks/MarkSquare'
import { MarkStack } from '@components/marks/MarkStack'
import { MarkSteps } from '@components/marks/MarkSteps'
import { MarkTalk } from '@components/marks/MarkTalk'
import { MarkTrade } from '@components/marks/MarkTrade'

// Keyed by slug so a renamed tool keeps its mark.
const TOOL_MARKS = {
  'google-presence-check': MarkGauge,
  'logo-background-remover': MarkCanvass,
  'qr-code-generator': MarkScan,
}

// Not in TOOLS_INDEX, because that list decides which `/tools/` routes exist and this page is top-level.
const SPEED_CHECK_ENTRY = {
  to: '/speed-check',
  label: 'Website Speed Check',
  summary: 'Google measures your page on a phone and this shows what came back.',
  mark: MarkCurve,
}

const TOOL_ENTRIES = [
  ...TOOLS_INDEX.map(tool => ({
    to: tool.path,
    label: tool.name,
    summary: tool.summary,
    mark: TOOL_MARKS[tool.slug],
  })),
  SPEED_CHECK_ENTRY,
]

const serviceEntry = service => ({
  to: service.path,
  label: service.name,
  summary: service.summary,
  mark: SERVICE_MARKS[service.slug],
})

const WEBSITE_ENTRIES = SERVICE_LINES.map(serviceEntry)
const INCLUDED_ENTRIES = INCLUDED_SERVICES.map(serviceEntry)
const SOFTWARE_ENTRIES = SOFTWARE_SERVICES.map(serviceEntry)

// Keyed by site host, not business name, so a renamed client keeps its row.
const FEATURED_STUDIES = [
  {
    displayUrl: 'faded-barbershop.com',
    summary: 'A Main Street barber shop in Liberty.',
  },
  {
    displayUrl: 'djrxexcellence.com',
    summary: 'Listing search for an agent working Dayton and Liberty County.',
  },
  {
    displayUrl: 'baytowngokarts.com',
    summary: 'Tickets and party packages for a Baytown go-kart track.',
  },
]

// Fallback slug for an entry without one; matches the spelling existing entries use.
const studySlug = project =>
  project.slug ||
  project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

// No marks: one drawing repeated beside client names adds nothing. Written against the build-time
// key, with PortfolioConstants marked pure, so client data stays out of the other site's chunk.
const CASE_STUDY_ENTRIES = IS_SECOND_SITE
  ? []
  : FEATURED_STUDIES.map(({ displayUrl, summary }) => {
      const project = PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === displayUrl)
      return (
        project && {
          to: `/portfolio/${studySlug(project)}`,
          label: project.name,
          summary,
        }
      )
    }).filter(Boolean)

// Read from the BlogSeriesConstants register, not BLOG_SERIES_INDEX, which would pull every article into the bar chunk.
// Written against the build-time key so the bundler drops this data from the other site's chunk.
const BLOG_SERIES_ENTRIES = IS_SECOND_SITE
  ? []
  : BLOG_SERIES.map(series => ({
      to: `/blog/series/${series.slug}`,
      label: series.name,
      summary: series.tagline,
      mark: SERIES_MARKS[series.mark],
    }))

const FACEBOOK_URL = FACEBOOK_PAGE_URL

// Kept here, not in `@data`: Instagram holds no reviews, so nothing else has to match it.
const INSTAGRAM_URL = 'https://www.instagram.com/taylorwebdev/'

// Built from the review registry; a network with no address is dropped. Uses the build-time key so the other site drops it.
const reviewLinks = (link, summarised) =>
  IS_SECOND_SITE
    ? []
    : reviewSourcesWith(link).map(source => ({
        href: source[link],
        label: source.label,
        summary: summarised ? source.holds : undefined,
        mark: REVIEW_SOURCE_MARKS[source.key],
      }))

// The accreditation leads when a profile exists, else the platform with the most review text, so the card is never empty.
// Written against the build-time key so the bundler drops this data from the other site's chunk.
const featureSource = IS_SECOND_SITE
  ? undefined
  : ['bbb', 'trustpilot'].map(reviewSource).find(source => source?.reads)

const REVIEW_FEATURE = featureSource && {
  href: featureSource.reads,
  label: featureSource.longLabel,
  summary: featureSource.featureLine,
  mark: REVIEW_SOURCE_MARKS[featureSource.key],
}

// What search lists for each part of the site, by name. /start is left out because the bar's own button opens it.
const STUDIO_NAV_GROUPS = [
  {
    key: 'services',
    label: 'Services',
    items: [...WEBSITE_ENTRIES, ...INCLUDED_ENTRIES, ...SOFTWARE_ENTRIES],
    feature: {
      to: '/services',
      label: 'All Services',
      summary: 'What each one covers, what keeps it running, and how long it takes.',
      mark: MarkIndex,
    },
  },
  {
    label: 'Work',
    items: [
      ...CASE_STUDY_ENTRIES,
      {
        to: '/process',
        label: 'The Process',
        summary: 'Six steps from the first call to launch day.',
        mark: MarkSteps,
      },
      {
        to: '/about',
        label: 'About Trenton',
        summary: 'How TaylorURL started, how I work, and how to reach me.',
        mark: MarkSquare,
      },
      {
        to: '/console/status',
        label: 'System Status',
        summary: 'Live uptime for every site under care.',
        mark: MarkPulse,
      },
      {
        to: '/industries',
        label: 'Industries',
        summary: 'What the site has to do for your trade, a page per trade.',
        mark: MarkTrade,
      },
      {
        to: '/areas',
        label: 'Service Areas',
        summary: 'Baytown, Houston, and the towns around them, a page each.',
        mark: MarkArea,
      },
    ],
    feature: {
      to: '/portfolio',
      label: 'Recent Work',
      summary: 'Live sites built for businesses around Baytown and Houston.',
      mark: MarkStack,
    },
  },
  {
    label: 'Reviews',
    items: [
      ...reviewLinks('reads', true),
      ...reviewLinks('writes', false),
      {
        to: '/portfolio',
        label: 'Recent Work',
        summary: 'The sites the reviews are about, all of them live.',
        mark: MarkStack,
      },
      {
        href: FACEBOOK_URL,
        label: 'Follow Along',
        summary: 'What is being built, posted as it goes live.',
        mark: MarkFacebook,
      },
      {
        href: INSTAGRAM_URL,
        label: 'See the Builds',
        summary: 'The same work in pictures, a site at a time.',
        mark: MarkInstagram,
      },
    ],
    feature: REVIEW_FEATURE,
  },
  {
    label: 'Tools',
    items: [...TOOL_ENTRIES, ...SOFTWARE_ENTRIES.filter(entry => entry.to.endsWith('/automation'))],
    feature: {
      to: '/tools',
      label: 'All Tools',
      summary: 'Free tools that run in your browser, with no account and no fee.',
      mark: MarkIndex,
    },
  },
  {
    label: 'Resources',
    items: [
      ...BLOG_SERIES_ENTRIES,
      {
        to: '/faq',
        label: 'Questions and Answers',
        summary: 'What a site costs, how long it takes, and who owns it when it is done.',
        mark: MarkQuery,
      },
      {
        to: '/live',
        label: 'Ask the Assistant',
        summary: 'A question about the work answered at whatever hour you thought of it.',
        mark: MarkNow,
      },
      {
        to: '/contact',
        label: 'Get in Touch',
        summary: 'Say what the business needs. You usually get a reply within the hour.',
        mark: MarkTalk,
      },
    ],
    feature: {
      to: '/blog',
      label: 'The Blog',
      summary: 'Plain-English pieces on websites, Google, and getting more customers.',
      mark: MarkPage,
    },
  },
]

// Runs down the first column then the second. Pages another footer column reaches are not repeated.
const STUDIO_PRIMARY_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/services', label: 'Services' },
  { to: '/industries', label: 'Industries' },
  { to: '/areas', label: 'Service Areas' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/tools', label: 'Free Tools' },
  { to: '/speed-check', label: 'Speed Check' },
  { to: '/process', label: 'Process' },
  { to: '/about', label: 'About' },
  { to: '/blog', label: 'Blog' },
  { to: '/faq', label: 'FAQ' },
  { to: '/live', label: 'Live Chat' },
  { to: '/contact', label: 'Contact' },
]

const STUDIO_LEGAL_LINKS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/license', label: 'License' },
]

export const SUPPORT_EMAIL = SITE.supportEmail
export const SALES_EMAIL = SITE.salesEmail

// Directory citations are matched against the display form, so pages must not format their own.
export const COMPANY_PHONE = SITE.phone
export const COMPANY_PHONE_HREF = SITE.phoneHref

// A service area with no street line, since visitors cannot be met. Matches the schema in `index.html`.
export const COMPANY_LOCATION = SITE.location

export const CONTACT_METHODS = [
  { value: 'either', label: 'Either Is Fine' },
  { value: 'email', label: 'Email Me' },
  { value: 'phone', label: 'Call Me' },
]

export const DEFAULT_CONTACT_METHOD = 'either'

export const BRAND_NAME = SITE.brandName

// Only accounts that exist. Google Business Profile is left out until its listing is public; its mark is already wired.
export const SOCIAL_LINKS = [
  {
    brand: 'facebook',
    label: 'Facebook',
    href: FACEBOOK_URL,
  },
  {
    brand: 'instagram',
    label: 'Instagram',
    href: INSTAGRAM_URL,
  },
]

/** Filtered against the route table so a link to a page this site does not serve cannot ship as a 404. */
const SERVED = new Set(SECOND_SITE_ROUTES.map(route => route.path))

/** Read from the string so a row cannot claim to be off-site while carrying a path. */
const isOffSite = target => typeof target === 'string' && target.includes('://')

/** Off-site `href` rows are kept: filtering on `to` alone silently dropped them on the subsidiary. */
const served = links =>
  IS_SECOND_SITE ? links.filter(link => isOffSite(link.href) || SERVED.has(link.to)) : links

export const NAV_GROUPS = IS_SECOND_SITE ? [] : STUDIO_NAV_GROUPS
export const PRIMARY_LINKS = served(STUDIO_PRIMARY_LINKS)
export const LEGAL_LINKS = served(STUDIO_LEGAL_LINKS)

/** For links written into components by hand, so they follow the route table too. */
export const serves = target => isOffSite(target) || !IS_SECOND_SITE || SERVED.has(target)

/** One record for all three buttons, since the second site has no /start. */
export const START_LINK = IS_SECOND_SITE
  ? { to: '/contact', label: 'Send an Enquiry' }
  : { to: '/start', label: 'Get a Price' }

export const HEADER_LINKS = IS_SECOND_SITE
  ? served([
      { to: '/services', label: 'Services' },
      { to: '/about', label: 'About' },
      { to: '/contact', label: 'Contact' },
    ])
  : [
      { to: '/services', label: 'Services' },
      { to: '/portfolio', label: 'Work' },
      { to: '/about', label: 'About' },
    ]

const asLink = service => ({ to: service.path, label: service.name })

const STUDIO_FOOTER_COLUMNS = [
  {
    head: 'Services',
    items: [
      ...SERVICE_LINES.map(asLink),
      ...INCLUDED_SERVICES.map(asLink),
      { to: '/services', label: 'All Services' },
    ],
  },
  {
    head: 'Work',
    items: [
      { to: '/portfolio', label: 'Portfolio' },
      { to: '/industries', label: 'Industries' },
      { to: '/areas', label: 'Service Areas' },
      { to: '/console/status', label: 'System Status' },
    ],
  },
  {
    head: 'Company',
    items: [
      { to: '/about', label: 'About' },
      { to: '/process', label: 'Process' },
      { to: '/faq', label: 'Questions' },
      { to: '/blog', label: 'Blog' },
      { to: '/contact', label: 'Contact' },
      { to: '/live', label: 'Ask the Assistant' },
    ],
  },
  {
    head: 'Free Tools',
    items: [
      { to: '/speed-check', label: 'Speed Check' },
      ...TOOLS_INDEX.map(tool => ({ to: tool.path, label: tool.name })),
      { to: '/tools', label: 'All Tools' },
    ],
  },
]

export const FOOTER_COLUMNS = IS_SECOND_SITE
  ? [{ head: 'Pages', items: PRIMARY_LINKS }]
  : STUDIO_FOOTER_COLUMNS.map(column => ({
      ...column,
      items: column.items.filter(item => serves(item.to)),
    }))
