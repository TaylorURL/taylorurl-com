/**
 * After adding an entry, run `npm run capture:portfolio` for its preview images.
 * Order alternates category on purpose: insert a new entry where it breaks up its neighbors.
 *
 * - `kind`       'client' or 'product'. Products are left out of client averages.
 * - `trades`     Trade slugs this site is proof for. Slugs with no trade page yet are fine.
 * - `town`       The one town the trade and town pages join on. Regional sites have none.
 * - `alsoIn`     Extra towns; only town pages read it.
 * - `hasStudy`   Whether PortfolioStudyConstants has a case study. Studies live there to keep this file small.
 * - `pagespeed`  Median PageSpeed scores over `runs` runs. Re-measure and update the date; never carry an old figure.
 */
export const PORTFOLIO_PROJECTS = [
  {
    name: 'Speedway 146',
    slug: 'speedway-146',
    kind: 'client',
    url: 'https://baytowngokarts.com',
    displayUrl: 'baytowngokarts.com',
    tagline: 'Local recreation · Conversion site',
    trades: ['recreation'],
    town: 'Baytown',
    location: 'Baytown, Texas',
    description:
      'Five-minute heats, indoor bounce houses, and a party room that seats sixty. The prices sit on one page and the tickets go through a checkout, so a parent planning Saturday can book without calling.',
    pagespeed: { mobile: 100, desktop: 100, runs: 3, measured: '2026-12-01' },
    hasStudy: true,
  },
  {
    name: 'Impressiva Printing',
    slug: 'impressiva-printing',
    kind: 'client',
    url: 'https://impressivaprinting.com',
    displayUrl: 'impressivaprinting.com',
    tagline: 'Custom print studio · Order portal',
    trades: ['printing'],
    location: 'Pasadena, Texas',
    description:
      'A hundred business cards or a ten-foot vinyl banner, off five different presses in one Pasadena shop. Customers upload the artwork, approve the proof, and follow the job through the pipeline the floor runs on.',
    pagespeed: { mobile: 99, desktop: 100, runs: 3, measured: '2026-12-02' },
    hasStudy: true,
  },
  {
    name: 'Dickinson Bayou Fleeting',
    slug: 'dickinson-bayou-fleeting',
    kind: 'client',
    url: 'https://dickinsonbayoufleeting.com',
    displayUrl: 'dickinsonbayoufleeting.com',
    tagline: 'Marine terminal · Dock leasing site',
    trades: ['marine-services'],
    town: 'Dickinson',
    location: 'Dickinson, Texas',
    description:
      'Two five-acre gated waterfront yards on the upper Texas Gulf Coast, let by the month with the shore crew already on them. Monochrome, with the rate and the phone number on every screen, because a phone on one bar out on a dock is what the site has to load on.',
    pagespeed: { mobile: 98, desktop: 100, runs: 3, measured: '2026-11-24' },
    hasStudy: true,
  },
  {
    name: 'Dylan Jordan Real Estate',
    slug: 'dylan-jordan-real-estate',
    kind: 'client',
    url: 'https://djrxexcellence.com',
    displayUrl: 'djrxexcellence.com',
    tagline: 'Real estate · Listing search',
    trades: ['real-estate'],
    town: 'Dayton',
    location: 'Dayton, Texas',
    description:
      'Listings across Dayton and the Liberty County towns around it, grouped by place rather than by a radius on a map. Buyers save what is worth a second look, put the shortlist side by side, and ask their questions on the listing itself.',
    pagespeed: { mobile: 98, desktop: 100, runs: 3, measured: '2026-11-30' },
    hasStudy: true,
  },
  {
    name: 'Southeast Arbor Care',
    slug: 'southeast-arbor-care',
    kind: 'client',
    url: 'https://southeastarbor.com',
    displayUrl: 'southeastarbor.com',
    tagline: 'Tree service · Service-area site',
    trades: ['tree-service'],
    town: 'Pasadena',
    location: 'Pasadena, Texas',
    description:
      'Removal, trimming, stump grinding, and storm work, out of a Pasadena family business started in 2000. Every service and every town the trucks work has a page of its own, and on a phone the number to call stays pinned to the bottom of the screen.',
    pagespeed: { mobile: 100, desktop: 100, runs: 5, measured: '2026-12-01' },
    hasStudy: true,
  },
  {
    name: 'TireTracker',
    slug: 'tiretracker',
    kind: 'product',
    url: 'https://www.tiretracker.app',
    displayUrl: 'tiretracker.app',
    tagline: 'Field service software · Dispatch and logging',
    trades: ['auto-repair'],
    alsoIn: ['Houston'],
    description:
      'Recordkeeping for commercial tire shops, built here rather than for a client. A technician logs tire positions, DOT codes, tread depths, photos, and a signature at the roadside, and the fleet customer reads that history in a portal instead of asking for it.',
    pagespeed: { mobile: 100, desktop: 100, runs: 3, measured: '2026-11-28' },
    hasStudy: true,
  },
  {
    name: 'DeluxFit by Angie',
    slug: 'deluxfit-by-angie',
    kind: 'client',
    url: 'https://deluxfitbyangie.com',
    displayUrl: 'deluxfitbyangie.com',
    tagline: 'Personal brand · Booking funnel',
    trades: ['fitness'],
    town: 'Houston',
    location: 'Houston, Texas',
    description:
      'Memberships, online coaching, and one-to-one sessions, each priced on a page of its own and sold through a checkout. The client then signs in to the same app for their plan, their nutrition, their bookings, and a thread with the coach.',
    pagespeed: { mobile: 98, desktop: 99, runs: 3, measured: '2026-12-02' },
    hasStudy: true,
  },
  {
    name: 'Hollingshead Harbor',
    slug: 'hollingshead-harbor',
    kind: 'client',
    url: 'https://hollingsheadharbor.com',
    displayUrl: 'hollingsheadharbor.com',
    tagline: 'Marine transport · Brand site',
    trades: ['marine-services'],
    description:
      'Bulk dry cargo, vessel and barge charter, and a network of thirteen harbors, run by the marine arm of a company family-owned since 1999. The employment application is a page in its own right, because a deckhand fills it in once, on a phone, standing on a dock.',
    pagespeed: { mobile: 99, desktop: 100, runs: 3, measured: '2026-12-02' },
    hasStudy: true,
  },
  {
    name: 'Compound Industrial Scale Services',
    slug: 'compound-scale-services',
    kind: 'client',
    url: 'https://ccscaleservices.com',
    displayUrl: 'ccscaleservices.com',
    tagline: 'Industrial services · Brand site',
    trades: ['welding', 'industrial'],
    town: 'Huffman',
    location: 'Huffman, Texas',
    description:
      'On-site calibration against certified test weights, repair, and a parts counter for industrial weighing equipment, out of a family-owned shop in Huffman, Texas. Every part carries a page of its own, so a search for a failed load cell lands on the thing itself.',
    pagespeed: { mobile: 99, desktop: 100, runs: 3, measured: '2026-12-02' },
    hasStudy: true,
  },
  {
    name: 'Faded Barber Shop',
    slug: 'faded-barber-shop',
    kind: 'client',
    url: 'https://faded-barbershop.com',
    displayUrl: 'faded-barbershop.com',
    tagline: 'Neighborhood barber · Walk-in shop',
    trades: ['barber-shop', 'hair-salon'],
    town: 'Liberty',
    location: 'Liberty, Texas',
    description:
      'Fades taken to skin, beard shaping cut to match the head, and straight razor shaves, on Main Street in Liberty since 2018. Tuesday through Thursday is by appointment and Friday is the walk-in day, which is the one thing most callers are ringing to find out.',
    pagespeed: { mobile: 98, desktop: 100, runs: 3, measured: '2026-12-02' },
    hasStudy: true,
  },
  {
    name: 'Delux Financial Solutions',
    slug: 'delux-financial-solutions',
    kind: 'client',
    url: 'https://deluxlavello.com',
    displayUrl: 'deluxlavello.com',
    tagline: 'Financial services · Brand site',
    trades: ['accounting'],
    town: 'Houston',
    location: 'Houston, Texas',
    description:
      'A Houston credit-education practice with four services compared side by side, an education section on the five factors behind a score, and every page published in English and Spanish. It states plainly that it is not a law firm and guarantees no outcome.',
    pagespeed: { mobile: 100, desktop: 100, runs: 3, measured: '2026-11-30' },
    hasStudy: true,
  },
  {
    name: 'SETX Football',
    slug: 'setx-football',
    kind: 'client',
    url: 'https://www.setxfootball.org',
    displayUrl: 'setxfootball.org',
    tagline: 'Youth sports camp · Parent portal',
    trades: ['youth-sports'],
    town: 'Daisetta',
    location: 'Daisetta, Texas',
    description:
      'Two half-days in Daisetta for kids five to twelve, with no tryouts and no bench. A parent registers, orders the shirts, and pays without being made to create a login first, then signs in later to follow it.',
    pagespeed: { mobile: 100, desktop: 100, runs: 3, measured: '2026-12-02' },
    hasStudy: true,
  },
  {
    name: 'Smyrna Tools',
    slug: 'smyrna-tools',
    kind: 'client',
    url: 'https://www.smyrnatools.com',
    displayUrl: 'smyrnatools.com',
    tagline: 'Operations platform · Management dashboard',
    trades: [],
    town: 'Baytown',
    alsoIn: ['Houston'],
    location: 'Baytown, Texas',
    description:
      'Every mixer, tractor, and trailer a concrete producer owns, plus the operators running them and the plant figures they produce, behind one sign-in. The public side of the site is the door and nothing else.',
    pagespeed: { mobile: 100, desktop: 100, runs: 3, measured: '2026-12-01' },
    hasStudy: true,
  },
]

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
 * Built from the parts, not `Date`: a bare date parses as UTC and would print a day early in Texas.
 *
 * @param {string} iso Date in `YYYY-MM-DD` form, as `pagespeed.measured` holds it.
 * @returns {string} e.g. `August 27, 2026`.
 */
export function formatMeasuredDate(iso) {
  const [year, month, day] = iso.split('-')
  return `${MONTHS[Number(month) - 1]} ${Number(day)}, ${year}`
}

/**
 * Client work only; studio products don't count toward claims about client sites.
 * The pure markers on this file's top-level calls let bundlers drop it from pages
 * that don't use it, such as taylor.website.
 */
export const CLIENT_PROJECTS = /*#__PURE__*/ PORTFOLIO_PROJECTS.filter(
  project => project.kind === 'client'
)

function meanScore(projects, strategy) {
  const total = projects.reduce((sum, project) => sum + project.pagespeed[strategy], 0)
  return Math.round(total / projects.length)
}

/** Computed, never typed into copy; PortfolioConstants.Scores.test.js fails a page that spells one out. */
export const PORTFOLIO_AVERAGES = {
  mobile: /*#__PURE__*/ meanScore(CLIENT_PROJECTS, 'mobile'),
  desktop: /*#__PURE__*/ meanScore(CLIENT_PROJECTS, 'desktop'),
}

/**
 * @param {string | null} trade Trade slug from `@constants/towns-and-trades/TradeConstants`.
 * @returns {Array<object>} Matching entries in portfolio order; empty when none match.
 */
export function portfolioProofFor(trade) {
  if (!trade) return []
  return PORTFOLIO_PROJECTS.filter(project => project.trades.includes(trade))
}

/** Fallback proof for a trade with no client of its own: the entries with a town. */
export const LOCAL_PORTFOLIO = /*#__PURE__*/ PORTFOLIO_PROJECTS.filter(project => project.town)

/**
 * Shared by the Portfolio view and the capture script so both agree on the path.
 *
 * @param {{ displayUrl: string }} project Entry from `PORTFOLIO_PROJECTS`.
 * @param {'desktop' | 'phone'} device Which of the two captures to point at.
 * @returns {string} Root-relative URL, e.g. `/portfolio/smyrnatools-com-desktop.webp`.
 */
export function portfolioPreviewSrc(project, device) {
  return `/portfolio/${project.displayUrl.replace(/\./g, '-')}-${device}.webp`
}

/**
 * JPEG copy for emails, because Outlook on Windows can't show WebP.
 *
 * @param {{ displayUrl: string }} project Entry from `PORTFOLIO_PROJECTS`.
 * @returns {string} Root-relative URL, e.g. `/portfolio/email/smyrnatools-com-desktop.jpg`.
 */
export function portfolioEmailPreviewSrc(project) {
  return `/portfolio/email/${project.displayUrl.replace(/\./g, '-')}-desktop.jpg`
}

// thum.io ignores `crop` and breaks on `maxAge`. `width` with `wait` gives a 1200px square,
// the largest render that waits long enough for slow pages; the capture script crops it to 16:10.
const SCREENSHOT_SERVICE_PREFIX = {
  desktop: 'https://image.thum.io/get/width/1280/wait/10/',
  phone: 'https://image.thum.io/get/iphoneX/wait/10/',
}

/**
 * The Portfolio view's fallback when a capture is missing, and the capture script's source.
 *
 * @param {{ url: string }} project Entry from `PORTFOLIO_PROJECTS`.
 * @param {'desktop' | 'phone'} device Which viewport to render.
 * @returns {string} Full thum.io URL for the shot.
 */
export function portfolioScreenshotServiceUrl(project, device) {
  return `${SCREENSHOT_SERVICE_PREFIX[device]}${project.url}`
}
