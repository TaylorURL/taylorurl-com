import { PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { placed } from '../../utils/portfolio/WalkStopUtility.js'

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

const NAMED = [...LEADS, ...WALL.flat()].map(stop => stop.host)

export const WALK_LEADS = placed(LEADS)
export const WALK_WALL = WALL.map(placed).filter(row => row.length)
export const WALK_REST = PORTFOLIO_PROJECTS.filter(
  project => !NAMED.includes(project.displayUrl)
).map((project, index) => ({ project, shape: index % 2 ? 'left' : 'right', phone: 'offset' }))

export const WALK = [...WALK_LEADS, ...WALK_WALL.flat(), ...WALK_REST].map(stop => stop.project)

// Sites whose own header draws badly, so a picture of one starts under it.
export const POOR_HEADERS = ['deluxfitbyangie.com']
