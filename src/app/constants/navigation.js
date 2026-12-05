import { PORTFOLIO_PROJECTS, portfolioPreviewSrc } from '@data/portfolio'
import { SERVICE_LINES } from '@data/services'
import { TRADES } from '@data/trades'
import { MarkFacebook, MarkGoogle, MarkTrustpilot, MarkYelp } from '@components/brandMarks'
import {
  GOOGLE_EVALUATE_URL,
  GOOGLE_PROFILE_URL,
  TRUSTPILOT_EVALUATE_URL,
  TRUSTPILOT_PROFILE_URL,
  YELP_PROFILE_URL,
} from '@data/reviews'
import { TOOLS_INDEX } from '@data/tools'
import {
  MarkArea,
  MarkAt,
  MarkCanvass,
  MarkFind,
  MarkFrame,
  MarkGuard,
  MarkIndex,
  MarkIssues,
  MarkPage,
  MarkPanel,
  MarkPulse,
  MarkQuery,
  MarkGauge,
  MarkRefit,
  MarkScan,
  MarkSquare,
  MarkStack,
  MarkSteps,
  MarkTag,
  MarkTalk,
  MarkTrade,
} from '@components/marks'

// The bar's curve and the three lengths it opens at, held as numbers because
// the panel, the drawer and the account menu are animated in JavaScript and a
// custom property is not a value Framer can read. They are the same values the
// stylesheet carries as --nav-easing, --nav-duration and --nav-duration-slow,
// so a curve tuned in one place is tuned in both; the drawer's own length is
// longer because it travels the height of the screen rather than opening in
// place. Reduced motion is answered at each opening, which is where the choice
// between a length and nothing is made.
export const NAV_EASE = [0.16, 1, 0.3, 1]
export const NAV_DURATION = 0.24
export const NAV_DURATION_SLOW = 0.3
export const NAV_DRAWER_DURATION = 0.42

// The mark each service page carries, keyed on the slug its route ends in, so
// a page renamed in the data keeps its drawing.
const SERVICE_MARKS = {
  'new-website': MarkFrame,
  redesign: MarkRefit,
  'online-tools': MarkPanel,
  care: MarkGuard,
  'business-email': MarkAt,
  seo: MarkFind,
}

// The mark each free tool carries, keyed on the slug its route ends in, so a
// tool renamed in the registry keeps its drawing.
const TOOL_MARKS = {
  'google-presence-check': MarkGauge,
  'logo-background-remover': MarkCanvass,
  'qr-code-generator': MarkScan,
}

const TOOL_ENTRIES = TOOLS_INDEX.map(tool => ({
  to: tool.path,
  label: tool.name,
  summary: tool.summary,
  mark: TOOL_MARKS[tool.slug],
}))

// The service pages that are not service lines. Each has a page under
// /services and none is priced or sold as one of the four lines, so the copy
// lives here rather than in `SERVICE_LINES`. A slug that later joins the data
// takes the wording from there instead of from this list.
const STANDALONE_SERVICES = [
  {
    slug: 'business-email',
    label: 'Business Email',
    summary: 'Mail on your own domain, set up and looked after.',
  },
  {
    slug: 'seo',
    label: 'Getting Found on Google',
    summary: 'The work that puts a business in front of people searching nearby.',
  },
]

const serviceEntry = ({ slug, label, summary }) => ({
  to: `/services/${slug}`,
  label,
  summary,
  mark: SERVICE_MARKS[slug],
})

const SERVICE_ENTRIES = [
  ...SERVICE_LINES.map(line =>
    serviceEntry({ slug: line.slug, label: line.name, summary: line.summary })
  ),
  ...STANDALONE_SERVICES.filter(page => !SERVICE_LINES.some(line => line.slug === page.slug)).map(
    serviceEntry
  ),
]

// The trades each column of the Industries panel names, in the order that
// column lists them. The heads are the terms a business owner would use for
// their own line of work rather than a split that balances the columns.
// `something-else` is the configurator's catch-all rather than a trade with a
// page of its own, so no column carries it.
const TRADE_COLUMNS = [
  {
    head: 'Trades and Contractors',
    ids: ['plumbing', 'hvac', 'electrical', 'roofing', 'fencing', 'concrete'],
  },
  {
    head: 'Property and Vehicles',
    ids: ['landscaping', 'pest-control', 'auto-repair', 'towing', 'storage', 'marine-services'],
  },
  {
    head: 'Health and Personal Care',
    ids: ['barber-shop', 'hair-salon', 'dentist', 'chiropractor', 'fitness'],
  },
  {
    head: 'Shops and Offices',
    ids: ['restaurant', 'law-firm', 'accounting', 'real-estate', 'printing'],
  },
]

// The client studies the Work panel names, keyed on the site each client
// trades under rather than on the business name, so a client renamed in
// `PORTFOLIO_PROJECTS` keeps its row and carries the new name into it. Three
// is the whole of what the panel names, and /portfolio carries the rest.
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
    summary: 'Booking and party rentals for a Baytown go-kart track.',
  },
]

// A study's route. Every entry in `PORTFOLIO_PROJECTS` spells its own slug;
// the derivation from the business name is the guard for an entry added
// without one, and it produces the same spelling the existing entries carry.
const studySlug = project =>
  project.slug ||
  project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

// The studies carry no mark. One drawing repeated down a column of client
// names says nothing the names do not already say.
const CASE_STUDY_ENTRIES = FEATURED_STUDIES.map(({ displayUrl, summary }) => {
  const project = PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === displayUrl)
  return project && { to: `/portfolio/${studySlug(project)}`, label: project.name, summary }
}).filter(Boolean)

// The same three studies the column lists, as the captures the portfolio
// renders. Reading them off `FEATURED_STUDIES` is what stops the strip from
// showing one set of sites while the names beside it say another.
const CASE_STUDY_SHOTS = FEATURED_STUDIES.map(({ displayUrl }) => {
  const project = PORTFOLIO_PROJECTS.find(entry => entry.displayUrl === displayUrl)
  return project && { src: portfolioPreviewSrc(project, 'desktop'), name: project.name }
}).filter(Boolean)

const tradeColumn = ({ head, ids }) => ({
  head,
  items: ids
    .map(id => TRADES.find(trade => trade.id === id))
    .filter(Boolean)
    .map(trade => ({ to: `/industries/${trade.id}`, label: trade.name })),
})

export const FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61591005089902'
export const FACEBOOK_REVIEWS_URL = `${FACEBOOK_URL}&sk=reviews`

// Where a review of this business can be read, and where one can be left.
//
// Both columns of the Reviews panel are built from this list in this order, so
// a network is named the same way in either, and adding one is a row here
// rather than a column there. A column draws only the rows carrying an address
// for it, so a network with nowhere to send a reader is dropped rather than
// drawn, which is what keeps the panel from offering a page that is not there.
//
// `holds` is what is on the other end, and only the reading column sets it:
// the column that leaves a review has said what every row on it does in its
// own head, and a line under each row would be that same sentence again.
const REVIEW_NETWORKS = [
  {
    label: 'Trustpilot',
    mark: MarkTrustpilot,
    profile: TRUSTPILOT_PROFILE_URL,
    evaluate: TRUSTPILOT_EVALUATE_URL,
    holds: 'Every review clients have left, in their own words.',
  },
  {
    label: 'Google',
    mark: MarkGoogle,
    profile: GOOGLE_PROFILE_URL,
    evaluate: GOOGLE_EVALUATE_URL,
    holds: 'Ratings on the Google listing, as customers left them.',
  },
  {
    label: 'Yelp',
    mark: MarkYelp,
    // Read from and never written to: Yelp suppresses reviews that were asked
    // for and can penalize the listing for the asking, so it carries no
    // address for leaving one.
    profile: YELP_PROFILE_URL,
    holds: 'What clients wrote on the Yelp listing.',
  },
  {
    label: 'Facebook',
    mark: MarkFacebook,
    profile: FACEBOOK_REVIEWS_URL,
    evaluate: FACEBOOK_REVIEWS_URL,
    holds: 'Recommendations left on the page.',
  },
]

const reviewColumn = (head, link, summarised) => ({
  head,
  items: REVIEW_NETWORKS.filter(network => network[link]).map(network => ({
    href: network[link],
    label: network.label,
    summary: summarised ? network.holds : undefined,
    mark: network.mark,
  })),
})

// The groups the bar carries, and what each one opens.
//
// The five are shaped around what a visitor arrived to settle rather than
// around how the site is filed: what can be built, who it gets built for, the
// work already standing, what other clients said about it, and what is worth
// reading before deciding. A group opens the shell's one panel, and the panel
// is columns: each has a head naming what is under it and entries carrying a
// destination and the line that says what is there.
//
// `feature` is the group's own index page, promoted onto a card beside the
// columns. Every group has one, so a panel always holds an answer when none of
// the rows is it.
//
// An entry without a `summary` is a name that already says what it is, and the
// panel sets those in a tighter row. Industries is the whole of that case:
// twenty-two trades read as a directory under four heads, where a line apiece
// would be a wall.
//
// An entry carries either a `to` for a route on this site or an `href` for one
// off it, and the routes are all real ones: the services come from
// `SERVICE_LINES`, the trades from `TRADES`, and the client studies from
// `PORTFOLIO_PROJECTS`, each keyed on what the route ends in, so a row cannot
// name something the data does not hold. Two sets stop at their index rather
// than running into the bar: the towns, which /areas carries in full, and the
// clients, of whom the panel names three and /portfolio holds all.
//
// /start is absent from the panels because the bar's own Start a Project
// button opens it, and /contact carries the slower route to the same
// conversation.
export const NAV_GROUPS = [
  {
    key: 'services',
    label: 'Services',
    columns: [
      { head: 'Websites', items: SERVICE_ENTRIES.slice(0, 2) },
      { head: 'Beyond the Site', items: SERVICE_ENTRIES.slice(2) },
      {
        head: 'What It Costs',
        items: [
          {
            to: '/pricing',
            label: 'Pricing',
            summary: 'What things cost up front, and what they cost each month.',
            mark: MarkTag,
          },
        ],
      },
    ],
    feature: {
      to: '/services',
      label: 'All Services',
      summary: 'What each one covers, what it costs to run, and how long it takes.',
      mark: MarkIndex,
    },
  },
  {
    key: 'industries',
    label: 'Industries',
    columns: TRADE_COLUMNS.map(tradeColumn),
    feature: {
      to: '/industries',
      label: 'All Industries',
      summary: 'Every trade, and what a site for it has to do.',
      mark: MarkTrade,
    },
  },
  {
    key: 'work',
    label: 'Work',
    columns: [
      { head: 'Case Studies', items: CASE_STUDY_ENTRIES },
      {
        head: 'How It Runs',
        items: [
          {
            to: '/process',
            label: 'The Process',
            summary: 'Six steps from the first call to launch day.',
            mark: MarkSteps,
          },
          {
            to: '/about',
            label: 'About Trenton',
            summary: 'Who builds it, and why there is no agency in between.',
            mark: MarkSquare,
          },
          {
            to: '/console/status',
            label: 'System Status',
            summary: 'Uptime for every site under care, updated continuously.',
            mark: MarkPulse,
          },
        ],
      },
      {
        head: 'Where I Work',
        items: [
          {
            to: '/areas',
            label: 'Service Areas',
            summary: 'Baytown, Houston, and the towns around them, a page each.',
            mark: MarkArea,
          },
        ],
      },
    ],
    feature: {
      to: '/portfolio',
      label: 'Recent Work',
      summary: 'Live sites built for businesses around Baytown and Houston.',
      mark: MarkStack,
      shots: CASE_STUDY_SHOTS,
    },
  },
  {
    key: 'reviews',
    label: 'Reviews',
    // The middle column is names alone, so it takes about half the width of
    // the two that carry a line under each name.
    columnTemplate: 'minmax(0, 1.15fr) minmax(0, 0.7fr) minmax(0, 1.15fr)',
    columns: [
      reviewColumn('Read the Reviews', 'profile', true),
      reviewColumn('Leave a Review', 'evaluate', false),
      {
        head: 'The Work Behind Them',
        items: [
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
        ],
      },
    ],
    feature: {
      href: TRUSTPILOT_PROFILE_URL,
      label: 'Rated on Trustpilot',
      summary: 'Reviews from the businesses these sites were built for.',
      mark: MarkTrustpilot,
      tone: 'trustpilot',
    },
  },
  {
    key: 'tools',
    label: 'Tools',
    columns: [
      { head: 'Free Tools', items: TOOL_ENTRIES },
      // The paid line sits beside the free ones so the two stay distinct: the
      // wording is read from the service data rather than restated here.
      {
        head: 'Built to Order',
        items: SERVICE_ENTRIES.filter(entry => entry.to.endsWith('/online-tools')),
      },
    ],
    feature: {
      to: '/tools',
      label: 'All Tools',
      summary: 'Free things a business owner can use now, no account and no fee.',
      mark: MarkIndex,
    },
  },
  {
    key: 'resources',
    label: 'Resources',
    columns: [
      {
        head: 'Reading',
        items: [
          {
            to: '/notes',
            label: 'The Newsletter',
            summary: 'A short letter every other week, straight to your inbox.',
            mark: MarkIssues,
          },
          {
            to: '/faq',
            label: 'Questions and Answers',
            summary: 'What things cost, how long they take, and who owns them.',
            mark: MarkQuery,
          },
        ],
      },
      {
        head: 'Talk',
        items: [
          {
            to: '/contact',
            label: 'Get in Touch',
            summary: 'Send a note about the business and what it needs.',
            mark: MarkTalk,
          },
        ],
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

// The footer's Sitemap column, one entry per listed page.
//
// The footer sets it in two columns, so the order runs down the first column
// and on into the second. A page the footer already reaches from another
// column belongs to that column alone: /console/status sits under Legal and
// /start is the Talk column's button, so neither is repeated here. The pages
// under /services, /industries, and /areas are reached from their own index
// rather than listed one by one.
export const PRIMARY_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/services', label: 'Services' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/industries', label: 'Industries' },
  { to: '/areas', label: 'Service Areas' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/tools', label: 'Free Tools' },
  { to: '/speed-check', label: 'Speed Check' },
  { to: '/process', label: 'Process' },
  { to: '/about', label: 'About' },
  { to: '/blog', label: 'Blog' },
  { to: '/notes', label: 'Newsletter' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
]

// The footer's Legal column. Separate from the sitemap so the policies keep
// their own heading rather than sitting among the pages they govern.
export const LEGAL_LINKS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/license', label: 'License' },
]

export const SUPPORT_EMAIL = 'trenton@taylorurl.com'
export const SALES_EMAIL = 'trenton@taylorurl.com'

// One answer for the number, in the two shapes a page needs it: the spacing a
// reader expects, and the digits a dial takes. Every citation on a directory is
// matched against the first of these, so a page that formats its own copy is a
// second answer rather than the same one.
export const COMPANY_PHONE = '(281) 862-8687'
export const COMPANY_PHONE_HREF = 'tel:+12818628687'

// The whole of the location claim. The work is carried out from Baytown and
// reaches the towns around it, and there is nowhere a visitor can be met, so
// the claim is an area and carries no street line. Every citation on a
// directory is matched against this, and the schema in `index.html` publishes
// the same two lines.
export const COMPANY_LOCATION = 'Baytown, Texas'

// How an inquiry says it wants to be answered. The form asks because the sender
// knows better than the page does: a number on the screen says a call is
// possible, not that it is wanted, and a reply that guesses gets it wrong about
// half the time.
export const CONTACT_METHODS = [
  { value: 'either', label: 'Either Is Fine' },
  { value: 'email', label: 'Email Me' },
  { value: 'phone', label: 'Call Me' },
]

export const DEFAULT_CONTACT_METHOD = 'either'

export const BRAND_NAME = 'TaylorURL LLC'

// Where the business can be followed. One entry per account that exists, so a
// page listing them shows what is actually there rather than a row of icons
// leading nowhere. `brand` names the glyph the view draws for it.
//
// The Google Business Profile is posted to through Buffer but is not here: it
// serves nothing public yet, so Maps answers its location id with an empty
// panel and a row for it would be an icon leading nowhere. `MarkGoogle` and the
// `google` entry in `BRAND_MARKS` are already drawn and wired, so the row is
// one line the day the listing surfaces.
export const SOCIAL_LINKS = [
  {
    brand: 'facebook',
    label: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61591005089902',
  },
  {
    brand: 'yelp',
    label: 'Yelp',
    href: 'https://www.yelp.com/biz/taylor-url-houston',
  },
]
