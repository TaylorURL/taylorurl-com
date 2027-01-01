import { siteName } from './SiteNameUtility.js'
import { heardAt, standing, telHref, time, who, words } from './LeadStateUtility.js'

// A message nobody answered in a month is past being the next thing to do. The Inbox still holds it.
const WAITING_MS = 30 * 24 * 60 * 60 * 1000

export function waitingLeads(leads, now = Date.now()) {
  return (leads || [])
    .filter(lead => !standing(lead) && now - time(heardAt(lead)) < WAITING_MS)
    .sort((a, b) => time(heardAt(b)) - time(heardAt(a)))
}

/** Everything waiting on the studio, the most costly to leave first. */
export function needsOf({ leads, clients, sites, routines }) {
  const down = (sites || [])
    .filter(site => site.status === 'outage')
    .map(site => ({
      key: `down:${site.id}`,
      title: `${site.name || siteName(site.domain)} is down`,
      detail: 'Its visitors cannot open it',
      action: 'Open',
      to: '/console/status',
    }))
  const written = waitingLeads(leads).map(lead => ({
    key: `lead:${lead.id}`,
    title: who(lead),
    detail: words(lead) || 'Sent an enquiry',
    action: lead.email || !lead.phone ? 'Reply' : 'Call',
    ...(lead.email || !lead.phone
      ? { to: `/console/inbox?lead=${lead.id}` }
      : { href: telHref(lead.phone) }),
  }))
  const owed = (clients || [])
    .filter(client => client.troubles?.length)
    .map(client => ({
      key: `money:${client.key}`,
      title: client.business || client.name || client.email,
      detail: client.troubles[0].note,
      action: 'Open',
      to: '/console/payments',
    }))
  const stopped = (routines || [])
    .filter(routine => routine.state === 'down')
    .map(routine => ({
      key: `routine:${routine.id}`,
      title: `${routine.label} stopped`,
      detail: routine.detail || routine.does,
      action: 'Open',
      to: '/console/server',
    }))
  return [...down, ...written, ...owed, ...stopped]
}
