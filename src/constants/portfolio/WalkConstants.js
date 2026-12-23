import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { clientLook } from '@constants/portfolio/ClientLookConstants'
import { placeOf, tradeOf } from '@utils/portfolio/WorkUtility'

// The order the portfolio walks in, and what each stop says. `phone` is how a lead is laid out on
// a phone: `spine` runs the name up the side of the picture. A client in neither list still gets
// a band of its own, after the wall.
const LEADS = [
  {
    host: 'southeastarbor.com',
    shape: 'wide',
    phone: 'full',
    line: 'Every service, and every town the trucks work, has a page of its own.',
  },
  {
    host: 'djrxexcellence.com',
    shape: 'right',
    phone: 'offset',
    line: 'Listings grouped by town, a shortlist to compare side by side, and questions asked on the listing itself.',
  },
  {
    host: 'setxfootball.org',
    shape: 'left',
    phone: 'full',
    line: 'A parent signs a kid up and orders the shirts with no account to make first, then pays after sign-up.',
  },
  {
    host: 'impressivaprinting.com',
    shape: 'wide',
    phone: 'spine',
    line: 'Customers upload the artwork, approve the proof and follow the job on the site.',
  },
  {
    host: 'faded-barbershop.com',
    shape: 'tall',
    phone: 'full',
    line: 'Tuesday through Thursday by appointment, Friday for walk-ins. The site says so before anyone has to call.',
  },
  {
    host: 'dickinsonbayoufleeting.com',
    shape: 'right',
    phone: 'spine-end',
    line: 'The monthly rates are on the home and services pages, the phone number is on every screen, and it loads on one bar out on a dock.',
  },
]

// Each row fills the window at one height, so a tile is as wide as its `cut`, width over height.
const WALL = [
  [
    {
      host: 'tiretracker.app',
      cut: 1.6,
      line: 'Every tire job logged at the roadside, and a portal where the fleet customer reads it.',
    },
    {
      host: 'hollingsheadharbor.com',
      cut: 1.2,
      line: 'A job application a deckhand can finish once, on a phone, standing on a dock.',
    },
  ],
  [
    {
      host: 'deluxfitbyangie.com',
      cut: 0.66,
      line: 'Members sign in for the training library, their progress and their bookings.',
    },
    {
      host: 'ccscaleservices.com',
      cut: 1.84,
      line: 'Every part has its own page, so a search for a failed load cell lands on it.',
    },
    {
      host: 'smyrnatools.com',
      cut: 0.66,
      small: 'desktop',
      line: 'Every mixer, tractor and trailer a concrete producer owns, behind one sign-in.',
    },
  ],
  [
    {
      host: 'deluxlavello.com',
      cut: 1.2,
      line: 'Four services compared side by side, on pages in English and Spanish.',
    },
    {
      host: 'baytowngokarts.com',
      cut: 1.6,
      line: 'Prices on one page, tickets through a checkout, and a party date locked in by phone.',
    },
  ],
]

const projectAt = host => PORTFOLIO_PROJECTS.find(project => project.displayUrl === host)
const placed = stops =>
  stops
    .map(({ host, ...stop }) => ({ ...stop, project: projectAt(host) }))
    .filter(stop => stop.project)

const NAMED = [...LEADS, ...WALL.flat()].map(stop => stop.host)

export const WALK_LEADS = placed(LEADS)
export const WALK_WALL = WALL.map(placed).filter(row => row.length)
export const WALK_REST = PORTFOLIO_PROJECTS.filter(
  project => !NAMED.includes(project.displayUrl)
).map((project, index) => ({ project, shape: index % 2 ? 'left' : 'right', phone: 'offset' }))

const WALK = [...WALK_LEADS, ...WALK_WALL.flat(), ...WALK_REST].map(stop => stop.project)

/** The client a case study hands over to: the next stop, and the first again after the last. */
export function nextOnWalk(slug) {
  return WALK[(WALK.findIndex(project => project.slug === slug) + 1) % WALK.length]
}

/** What they do and where, as one phrase. A studio product says so, never passing for a client. */
export function whatAndWhere(project) {
  const place = project.kind === 'product' ? 'studio product' : placeOf(project)
  return [tradeOf(project), place].filter(Boolean).join(', ')
}

function colours(ground, ink, accent, onAccent) {
  return {
    '--tu-ground': ground,
    '--tu-ink': ink,
    '--tu-soft': ink,
    '--tu-line': `color-mix(in srgb, ${ink} 35%, transparent)`,
    '--tu-act': accent,
    '--tu-act-ink': onAccent,
    '--tu-act-hi': ink,
    '--tu-act-hi-ink': ground,
    color: ink,
  }
}

/** A client's own colours, under the names every shared piece reads. */
export function worldOf(project) {
  const { ground, ink, accent, onAccent } = clientLook(project)
  return colours(ground, ink, accent, onAccent)
}

// Sites whose own header draws badly, so a picture of one starts under it.
const POOR_HEADERS = ['deluxfitbyangie.com']

/** The class that starts a client's picture under their header, for a site that needs it. */
export const cropOf = project =>
  POOR_HEADERS.includes(project.displayUrl) ? 'is-under-header' : ''

const channels = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))
const isColour = hex => Math.max(...channels(hex)) - Math.min(...channels(hex)) > 40

/** The client's loudest colour as the ground: their button's, or their own ground when the button is black or white. */
export function loudOf(project) {
  const { ground, ink, accent, onAccent } = clientLook(project)
  return isColour(accent)
    ? colours(accent, onAccent, onAccent, accent)
    : colours(ground, ink, ink, ground)
}
