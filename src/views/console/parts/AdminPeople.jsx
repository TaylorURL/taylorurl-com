import { useState } from 'react'
import { ChevronDown, Plus } from 'lucide-react'
import { displayDomain } from '@utils/domains/DomainUtility'
import { Badge } from '../../../components/console/Badge'
import { EmptyRow } from '../../../components/console/EmptyRow'
import { Panel } from '../../../components/console/Panel'
import { PanelBody } from '../../../components/console/PanelBody'
import { PanelFoot } from '../../../components/console/PanelFoot'
import { SkeletonRows } from '../../../components/console/SkeletonRows'
import { DOMAIN_NOTE, SEARCHED } from '../../../constants/console/AdminRosterConstants'
import { nothing } from '../../../utils/console/AdminRosterUtility'
import { AdminMemberChip } from './AdminMemberChip'
import { AdminSearchBar } from './AdminSearchBar'

const ACCOUNT_ROLES = [
  { value: 'client', label: 'Client' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admin' },
]

const ROLE_TONE = { admin: 'accent', staff: 'warn', client: 'plain' }

function roleLabel(role) {
  return ACCOUNT_ROLES.find(known => known.value === role)?.label || role
}

function RoleControl({ role, name, locked, busy, onPick }) {
  const [open, setOpen] = useState(false)
  const tone = ROLE_TONE[role] || 'plain'

  // An admin cannot remove their own role, so their own row offers nothing to press.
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
        className="console-badge-button"
      >
        <Badge tone={tone}>{roleLabel(role)}</Badge>
        <ChevronDown className="h-3.5 w-3.5 text-paper-soft" strokeWidth={2} aria-hidden="true" />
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
      className="console-select w-full"
    >
      {ACCOUNT_ROLES.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

function GrantControl({ options, onGrant, busy }) {
  const [open, setOpen] = useState(false)

  if (!options.length) return null
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="console-quiet is-small">
        <Plus className="h-4 w-4" aria-hidden="true" />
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
      className="console-select"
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

function PersonName({ person }) {
  const name = person.full_name || person.email
  return (
    <>
      <span className="block truncate font-medium text-ink-paper" title={name}>
        {name}
      </span>
      {person.full_name && (
        <span className="console-label text-paper-faint block truncate" title={person.email}>
          {person.email}
        </span>
      )}
    </>
  )
}

function EverySite() {
  return <Badge title="Granted by the role, not by a grant on a site">Every Site</Badge>
}

function PeopleCard({ area, people, shown, query, onQuery, loading, children }) {
  return (
    <Panel
      area={area}
      title="People"
      aside={query ? `${shown.length} of ${people.length}` : `${people.length} accounts`}
      loading={loading}
    >
      {people.length >= SEARCHED && (
        <AdminSearchBar
          label="Search Accounts"
          placeholder="Search by name or email"
          value={query}
          onChange={onQuery}
        />
      )}
      {children}
    </Panel>
  )
}

export function PeopleTable({ sites, me, acting, act, ...roll }) {
  const { people, shown, loading } = roll
  return (
    <PeopleCard {...roll}>
      <PanelBody>
        <table className="console-table console-table-stack" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className="w-[27%]">
                Account
              </th>
              <th scope="col" className="w-[7.5rem]">
                Role
              </th>
              <th scope="col">Can Open</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={3} rows={4} />
            ) : shown.length ? (
              shown.map(person => {
                const held = new Set(person.memberships.map(row => row.site_id))
                const key = `person:${person.profile_id}`
                return (
                  <tr key={person.profile_id} className="align-top">
                    <td>
                      <PersonName person={person} />
                    </td>
                    <td>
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
                    <td>
                      {person.role === 'client' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {person.memberships.map(row => (
                            <AdminMemberChip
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
                            options={sites.filter(site => !held.has(site.site_id))}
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
                        <EverySite />
                      )}
                    </td>
                  </tr>
                )
              })
            ) : (
              <EmptyRow cols={3}>{nothing(people, 'accounts')}</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
      <PanelFoot>
        <p>{DOMAIN_NOTE}</p>
      </PanelFoot>
    </PeopleCard>
  )
}

export function PeopleRoll(roll) {
  const { people, shown, loading } = roll
  return (
    <PeopleCard {...roll}>
      <PanelBody>
        <table className="console-table" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className="w-[36%]">
                Account
              </th>
              <th scope="col" className="w-[27%]">
                Role
              </th>
              <th scope="col" className="is-end w-[37%]">
                Sites
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={3} rows={5} />
            ) : shown.length ? (
              shown.map(person => (
                <tr key={person.profile_id}>
                  <td>
                    <PersonName person={person} />
                  </td>
                  <td>
                    <Badge tone={ROLE_TONE[person.role] || 'plain'}>{roleLabel(person.role)}</Badge>
                  </td>
                  <td className="is-end">
                    {person.role === 'client' ? (
                      <span
                        className={`${person.memberships.length ? 'text-ink-paper' : 'text-paper-faint'}`}
                      >
                        {person.memberships.length}
                      </span>
                    ) : (
                      <EverySite />
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow cols={3}>{nothing(people, 'accounts')}</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
    </PeopleCard>
  )
}
