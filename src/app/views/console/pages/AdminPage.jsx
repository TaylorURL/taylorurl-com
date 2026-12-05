import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useSession } from '@hooks/useSession'
import { useAdminFeed } from '@hooks/useAdminFeed'
import { displayDomain } from '@utils/domains'
import {
  Badge,
  ConsoleError,
  ConsolePage,
  EmptyRow,
  Panel,
  PanelFoot,
  SectionNotice,
  SkeletonRows,
  ViewNav,
} from '../ui'
import { useView } from '../lib/views'
import { CELL, MONO_LABEL, QUIET, SELECT, TH } from '../lib/tokens'
import { SiteIcon } from '../SiteIcon'

/**
 * Who holds an account, what each of them can open, and which site belongs to
 * whom.
 *
 * People and sites are two views of one set of facts, so they are read in one
 * request and drawn beside each other rather than behind a tab or a screen
 * apart. A grant made on the People table shows up on the Sites table without a
 * second look, because both are redrawn from the read that follows every
 * change, and level with each other both of them are in view while it happens.
 *
 * Neither table is wide data. An account is a name, a role and a handful of
 * sites; a site is a domain, an owner and a handful of readers. Given the whole
 * width each spends most of it on gaps between three columns, so each takes
 * half and the facts that belong to one row sit close enough to read as one.
 *
 * Nothing here is what enforces any of it. The endpoint refuses any account
 * that is not an admin and each change is a database function holding its own
 * rules; this is the surface those rules are worked through.
 */

const ACCOUNT_ROLES = [
  { value: 'client', label: 'Client' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admin' },
]

// A role is read far more often than it is changed, and the three of them are
// three different amounts of reach rather than three names, so each carries its
// own tone.
const ROLE_TONE = { admin: 'accent', staff: 'warn', client: 'plain' }

/** What a role is called, falling back to whatever the row actually holds. */
function roleLabel(role) {
  return ACCOUNT_ROLES.find(known => known.value === role)?.label || role
}

/** A site a person can open, with the way to take it back off them. */
function MemberChip({ label, source, onRemove, busy }) {
  return (
    <span
      className={`${MONO_LABEL} border-hair-paper inline-flex items-center gap-1.5 rounded-sm border bg-[color:var(--paper-field)] py-1.5 pl-2.5 pr-1.5 text-ink-paper`}
      title={source === 'domain' ? 'Joined by email domain' : 'Granted by an admin'}
    >
      <span className={source === 'domain' ? 'text-paper-soft' : 'text-ink-paper'}>{label}</span>
      <button
        type="button"
        onClick={onRemove}
        disabled={busy}
        className="text-paper-faint flex h-5 w-5 cursor-pointer items-center justify-center rounded-sm transition-colors duration-150 hover:text-[color:var(--danger)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Remove {label}</span>
      </button>
    </span>
  )
}

/**
 * The role a person holds, and the picker that changes it one click in.
 *
 * A column of dropdowns is a column of chrome standing in for three words, and
 * a role is read many times for every time it is changed. Closed, the role is a
 * badge like every other state the console reports; open, it is the same select
 * it always was.
 */
function RoleControl({ role, name, locked, busy, onPick }) {
  const [open, setOpen] = useState(false)
  const tone = ROLE_TONE[role] || 'plain'

  // An admin cannot take their own role off themselves, so their own row states
  // the role and offers nothing to press.
  if (locked) {
    return (
      <Badge tone={tone} title="An admin cannot change their own role.">
        {roleLabel(role)}
      </Badge>
    )
  }

  if (!open) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded-sm transition-opacity duration-150 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Badge tone={tone}>{roleLabel(role)}</Badge>
        <span className="sr-only">Change the role on {name}</span>
      </button>
    )
  }

  return (
    <select
      autoFocus
      aria-label={`Role for ${name}`}
      value={role}
      disabled={busy}
      onBlur={() => setOpen(false)}
      onChange={event => {
        if (event.target.value !== role) onPick(event.target.value)
        setOpen(false)
      }}
      className={`${SELECT} w-full`}
    >
      {ACCOUNT_ROLES.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

/** The picker that adds a site to a person, closed until it is asked for. */
function GrantControl({ options, onGrant, busy }) {
  const [open, setOpen] = useState(false)

  if (!options.length) return null
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={QUIET}>
        <Plus className="h-3 w-3" aria-hidden="true" />
        Add Site
      </button>
    )
  }
  return (
    <select
      autoFocus
      value=""
      disabled={busy}
      onBlur={() => setOpen(false)}
      onChange={event => {
        if (event.target.value) onGrant(event.target.value)
        setOpen(false)
      }}
      className={SELECT}
    >
      <option value="">Pick a Site</option>
      {options.map(site => (
        <option key={site.site_id} value={site.site_id}>
          {displayDomain(site.name)}
        </option>
      ))}
    </select>
  )
}

/** The two rolls the section keeps, one view each. */
const ADMIN_VIEWS = [
  { key: 'people', label: 'People' },
  { key: 'sites', label: 'Sites' },
]

export default function AdminPage() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const { data, error, loading, acting, act } = useAdminFeed({ token, enabled: Boolean(token) })

  const people = data?.people || []
  const sites = data?.sites || []
  const me = session?.user?.id ?? null
  const [view, go] = useView(ADMIN_VIEWS)

  const byName = [...sites].sort((a, b) => a.name.localeCompare(b.name))

  // A refusal with nothing behind it is the whole answer, so it is shown in
  // place of the tables rather than above two empty ones.
  if (error && !data) return <SectionNotice>{error}</SectionNotice>

  return (
    <ConsolePage>
      <ConsoleError>{error}</ConsoleError>

      <ViewNav
        views={[
          { key: 'people', label: 'People', count: people.length, loading },
          { key: 'sites', label: 'Sites', count: sites.length, loading },
        ]}
        current={view}
        onPick={go}
        label="Admin views"
      />

      {view === 'people' ? (
        <Panel title="People" aside={`${people.length} accounts`} loading={loading}>
          <div className="overflow-x-auto">
            {/* Fixed columns rather than shared-out ones: a name and a role are
                each as wide as they need to be, and the sites a person can open
                take everything left, because that is the cell that grows. */}
            <table
              className="w-full min-w-[420px] table-fixed border-collapse text-[13px]"
              aria-busy={loading}
            >
              <thead>
                <tr>
                  <th scope="col" className={`${TH} w-[11rem]`}>
                    Account
                  </th>
                  <th scope="col" className={`${TH} w-[6rem]`}>
                    Role
                  </th>
                  <th scope="col" className={TH}>
                    Can Open
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <SkeletonRows cols={3} rows={4} />
                ) : people.length ? (
                  people.map(person => {
                    const held = new Set(person.memberships.map(row => row.site_id))
                    const key = `person:${person.profile_id}`
                    return (
                      <tr key={person.profile_id} className="border-hair-paper border-t align-top">
                        <td className={CELL}>
                          <span
                            className="block truncate font-medium text-ink-paper"
                            title={person.full_name || person.email}
                          >
                            {person.full_name || person.email}
                          </span>
                          {person.full_name && (
                            <span
                              className={`${MONO_LABEL} text-paper-faint block truncate`}
                              title={person.email}
                            >
                              {person.email}
                            </span>
                          )}
                        </td>
                        <td className={CELL}>
                          <RoleControl
                            role={person.role}
                            name={person.full_name || person.email}
                            locked={person.profile_id === me}
                            busy={acting === key}
                            onPick={role =>
                              act({ action: 'set_role', profile_id: person.profile_id, role }, key)
                            }
                          />
                        </td>
                        <td className={CELL}>
                          {person.role === 'client' ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {person.memberships.map(row => (
                                <MemberChip
                                  key={row.site_id}
                                  label={displayDomain(row.name)}
                                  source={row.source}
                                  busy={acting === key}
                                  onRemove={() =>
                                    act(
                                      {
                                        action: 'revoke',
                                        site_id: row.site_id,
                                        profile_id: person.profile_id,
                                      },
                                      key
                                    )
                                  }
                                />
                              ))}
                              <GrantControl
                                busy={acting === key}
                                options={byName.filter(site => !held.has(site.site_id))}
                                onGrant={siteId =>
                                  act(
                                    {
                                      action: 'grant',
                                      site_id: siteId,
                                      profile_id: person.profile_id,
                                      role: 'viewer',
                                    },
                                    key
                                  )
                                }
                              />
                            </div>
                          ) : (
                            <Badge title="Granted by the role, not by a grant on a site">
                              Every Site
                            </Badge>
                          )}
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <EmptyRow cols={3}>No accounts yet.</EmptyRow>
                )}
              </tbody>
            </table>
          </div>

          <PanelFoot>
            <p className="leading-relaxed">
              A signup whose email domain matches a site&apos;s own domain joins that site as a
              viewer on the way in, and a subdomain of that domain counts too. Anything granted here
              outranks that match and is never taken back by it.
            </p>
          </PanelFoot>
        </Panel>
      ) : (
        <Panel title="Sites" aside={`${sites.length} tracked`} loading={loading}>
          <div className="overflow-x-auto">
            <table
              className="w-full min-w-[420px] table-fixed border-collapse text-[13px]"
              aria-busy={loading}
            >
              <thead>
                <tr>
                  <th scope="col" className={`${TH} w-[13rem]`}>
                    Site
                  </th>
                  <th scope="col" className={`${TH} w-[8rem]`}>
                    Owner
                  </th>
                  <th scope="col" className={TH}>
                    Readers
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <SkeletonRows cols={3} rows={5} />
                ) : (
                  byName.map(site => {
                    const key = `site:${site.site_id}`
                    return (
                      <tr key={site.site_id} className="border-hair-paper border-t align-top">
                        <td className={CELL}>
                          <span className="flex items-center gap-2.5">
                            <SiteIcon host={site.name} name={site.name} />
                            <span
                              className="min-w-0 truncate font-medium text-ink-paper"
                              title={displayDomain(site.name)}
                            >
                              {displayDomain(site.name)}
                            </span>
                          </span>
                          <span className={`${MONO_LABEL} text-paper-faint block`}>
                            {(site.origins || []).length} origins
                          </span>
                          {/* The key belongs to the site rather than to a column
                              of its own: it is copied out once when a site is
                              wired up and read almost never after that. */}
                          <span className="block break-all font-mono text-[12px] text-paper-soft">
                            {site.site_key}
                          </span>
                        </td>
                        <td className={CELL}>
                          <select
                            aria-label={`Owner of ${displayDomain(site.name)}`}
                            value={site.owner?.profile_id || ''}
                            disabled={acting === key}
                            onChange={event =>
                              act(
                                {
                                  action: 'set_owner',
                                  site_id: site.site_id,
                                  profile_id: event.target.value || null,
                                },
                                key
                              )
                            }
                            className={`${SELECT} w-full`}
                          >
                            <option value="">Nobody</option>
                            {people.map(person => (
                              <option key={person.profile_id} value={person.profile_id}>
                                {person.full_name || person.email}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className={CELL}>
                          {site.members.length ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {site.members.map(member => (
                                <MemberChip
                                  key={member.profile_id}
                                  label={member.email}
                                  source={member.source}
                                  busy={acting === key}
                                  onRemove={() =>
                                    act(
                                      {
                                        action: 'revoke',
                                        site_id: site.site_id,
                                        profile_id: member.profile_id,
                                      },
                                      key
                                    )
                                  }
                                />
                              ))}
                            </div>
                          ) : (
                            <span className={`${MONO_LABEL} text-paper-faint`}>Nobody yet</span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </ConsolePage>
  )
}
