import { MarkAccess } from '@components/marks/MarkAccess'
import { MarkDial } from '@components/marks/MarkDial'
import { MarkDials } from '@components/marks/MarkDials'
import { MarkGauge } from '@components/marks/MarkGauge'
import { MarkIndex } from '@components/marks/MarkIndex'
import { MarkInflow } from '@components/marks/MarkInflow'
import { MarkPulse } from '@components/marks/MarkPulse'
import { MarkRack } from '@components/marks/MarkRack'
import { MarkTender } from '@components/marks/MarkTender'

/**
 * The one list the sidebar, the mobile tabs and the router read, so sections cannot drift.
 * `mark` is all that shows when the sidebar is collapsed, so no two may look alike.
 * `locked` sections show to a signed-out visitor but send them to sign in; `admin` hides the row and ConsoleFrame also blocks the address.
 * `figures: false` drops the traffic strip, `account: true` answers for the account, `scope: false` has no site chooser.
 */

export const SECTIONS = [
  {
    id: 'overview',
    mark: MarkIndex,
    group: 'Site',
    path: '',
    label: 'Overview',
    description: 'Who is on the site now, and this month’s visitors, pages and sources.',
    meta: 'The traffic of every site under care on one screen: who is reading right now, visitors and pageviews over the window you pick, the pages carrying the most of it, and where readers came from.',
  },
  {
    id: 'vitals',
    mark: MarkGauge,
    group: 'Site',
    path: 'vitals',
    label: 'Speed',
    description: 'What a page costs to open, on a phone and on a desktop.',
    title: 'Speed - Console',
    meta: 'PageSpeed readings for every site: performance, accessibility, best practices, and SEO, measured on both a throttled phone and a desktop.',
  },
  {
    id: 'status',
    mark: MarkPulse,
    group: 'Site',
    path: 'status',
    label: 'Status',
    description: 'Uptime, open issues, and the last thirty days per site.',
    title: 'Live System Status',
    meta: 'Live uptime for every site TaylorURL hosts and maintains: what is answering right now, any open issue, and the outages of the last thirty days.',
    public: true,
  },
  {
    id: 'inbox',
    mark: MarkInflow,
    group: 'Studio',
    path: 'inbox',
    label: 'Inbox',
    admin: true,
    // Replies are people, not site activity, so the strip, window and site chooser do not apply.
    account: true,
    scope: false,
    figures: false,
    description: 'Everybody who wrote back to an email, and every enquiry, with the conversation.',
    title: 'Inbox - Console',
    meta: 'Every person who answered an outreach email, and every enquiry from the site, the ads and the phone, newest first, with the conversation and the way to answer it.',
  },
  {
    id: 'calls',
    mark: MarkDial,
    group: 'Studio',
    path: 'calls',
    label: 'Call List',
    admin: true,
    // A business to call has no site or time window, so the strip and choosers do not apply.
    account: true,
    scope: false,
    figures: false,
    description: 'The businesses worth ringing, callbacks first, and the result of every call.',
    title: 'Call List - Console',
    meta: 'The businesses worth calling, with the callbacks that are due first and the reason each one is on the list, and the record of every call placed.',
  },
  {
    id: 'payments',
    mark: MarkTender,
    group: 'Studio',
    path: 'payments',
    label: 'Payments',
    admin: true,
    // A fee is the same whichever site is chosen, so the strip and choosers do not apply.
    account: true,
    scope: false,
    description: 'What every client pays, and everything they have paid.',
    title: 'Payments - Console',
    meta: 'Every client who pays for a build or for the care that runs it: what each is on and how often it comes round, what they paid up front, everything received to date, and any arrangement that is not billing the way it should.',
  },
  {
    id: 'admin',
    mark: MarkAccess,
    group: 'Studio',
    path: 'admin',
    label: 'Admin',
    admin: true,
    scope: false,
    description: 'Accounts, the sites they can open, and who owns what.',
    title: 'Admin - Console',
    meta: 'Every account and every site side by side: what each person may open, which site belongs to whom, and the roles that decide both.',
  },
  {
    id: 'server',
    mark: MarkRack,
    group: 'Studio',
    path: 'server',
    label: 'Server',
    admin: true,
    // The server is not one of the sites, so the strip and choosers do not apply.
    account: true,
    scope: false,
    figures: false,
    description: 'The machine behind the monitoring, and every routine on it.',
    title: 'Sunday Server - Console',
    meta: 'The Sunday Server, which runs everything visitor-facing that is not a site: how long it has been up, what it is carrying, and whether each of the routines on it is running, behind or stopped.',
  },
  {
    id: 'settings',
    mark: MarkDials,
    group: 'Account',
    path: 'settings',
    label: 'Settings',
    menu: false,
    account: true,
    scope: false,
    description: 'The name on the account and how it signs in.',
    title: 'Account Settings - Console',
    meta: 'Everything about the account rather than the figures in it: the name on it, the address and password it signs in with, two-factor authentication, the sessions it holds, and closing it.',
  },
]

/** The headings the sidebar files sections under, in the order they appear. */
export const GROUPS = ['Site', 'Studio']

/** A client sees only the first heading: every section under the second is `admin`. */
export const GROUP_LABELS = {
  Site: 'Site',
  Studio: 'Studio',
}

/** Only decides what is offered: the endpoints behind `admin` sections refuse other accounts themselves. */
export function menuSections({ signedIn, role }) {
  return SECTIONS.filter(
    section => section.menu !== false && (!section.admin || role === 'admin')
  ).map(section => ({
    ...section,
    locked: !signedIn && !section.public,
  }))
}

export function sectionHref(section) {
  return section.path ? `/console/${section.path}` : '/console'
}
