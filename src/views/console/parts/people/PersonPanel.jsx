import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { useToast } from '@hooks/chrome/useToast'
import { Panel } from '../../../../components/console/Panel'
import { SearchField } from '../../../../components/console/SearchField'
import { SiteIcon } from '../../../../components/console/SiteIcon'
import { ACCOUNT_ROLES, DOMAIN_NOTE } from '../../../../constants/console/RosterConstants'
import { personName, siteMatches } from '../../../../utils/console/AdminRosterUtility'
import { siteName } from '../../../../utils/console/SiteNameUtility'

/** One account, being edited. Nothing is sent until Save Changes, which makes each change in turn. */
export function PersonPanel({ person, sites, mine, acting, act, onClose }) {
  const had = person.memberships.map(row => row.site_id)
  // Kept as differences, so a change somebody else makes meanwhile is never undone by this one.
  const [picked, setPicked] = useState(null)
  const [adds, setAdds] = useState([])
  const [drops, setDrops] = useState([])
  const [query, setQuery] = useState('')
  const toast = useToast()

  const key = `person:${person.profile_id}`
  const busy = acting === key
  const role = picked ?? person.role
  const added = adds.filter(id => !had.includes(id))
  const taken = drops.filter(id => had.includes(id))
  const holds = id => (had.includes(id) ? !drops.includes(id) : adds.includes(id))
  const changed = role !== person.role || added.length > 0 || taken.length > 0
  const joined = new Set(
    person.memberships.filter(row => row.source === 'domain').map(row => row.site_id)
  )

  const toggle = id => {
    const flip = now => (now.includes(id) ? now.filter(one => one !== id) : [...now, id])
    if (had.includes(id)) setDrops(flip)
    else setAdds(flip)
  }

  const reset = () => {
    setPicked(null)
    setAdds([])
    setDrops([])
  }

  const save = async () => {
    const whose = { profile_id: person.profile_id }
    const changes = [
      ...(role === person.role ? [] : [{ action: 'set_role', ...whose, role }]),
      ...added.map(site_id => ({ action: 'grant', site_id, ...whose, role: 'viewer' })),
      ...taken.map(site_id => ({ action: 'revoke', site_id, ...whose })),
    ]
    for (const change of changes) {
      // A refusal has already said why; what did land is on the screen again from the read after it.
      if (!(await act(change, key))) return
    }
    reset()
    toast(`${personName(person)} is saved.`, 'success')
  }

  const shown = (query ? sites.filter(site => siteMatches(site, query)) : sites)
    .slice()
    .sort((a, b) => Number(had.includes(b.site_id)) - Number(had.includes(a.site_id)))

  return (
    <Panel color="blue" busy={busy}>
      <div className="console-form flex-1">
        <header className="console-pick-head">
          <div>
            <h2>{personName(person)}</h2>
            {person.full_name && <p>{person.email}</p>}
          </div>
          <button
            type="button"
            className="console-quiet is-round console-back"
            aria-label="Back to People"
            onClick={onClose}
          >
            <X className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>

        <div role="group" aria-labelledby="person-role">
          <span className="console-label" id="person-role">
            Role
          </span>
          {mine ? (
            <p className="text-[17px]">
              Admin. You cannot change your own role; another admin can.
            </p>
          ) : (
            <div className="console-choices">
              {ACCOUNT_ROLES.map(option => (
                <button
                  key={option.value}
                  type="button"
                  className="console-choice"
                  aria-pressed={role === option.value}
                  disabled={busy}
                  onClick={() => setPicked(option.value)}
                >
                  {option.label}
                  <small>{option.can}</small>
                </button>
              ))}
            </div>
          )}
        </div>

        {role === 'client' ? (
          <div role="group" aria-labelledby="person-sites">
            <span className="console-label" id="person-sites">
              Sites they can open
            </span>
            <SearchField
              label="Find a site"
              placeholder="Find a site"
              value={query}
              onChange={setQuery}
            />
            <div className="console-toggles">
              {shown.map(site => {
                const on = holds(site.site_id)
                return (
                  <button
                    key={site.site_id}
                    type="button"
                    className="console-toggle"
                    aria-pressed={on}
                    disabled={busy}
                    title={joined.has(site.site_id) ? 'Joined by their email domain' : site.name}
                    onClick={() => toggle(site.site_id)}
                  >
                    <SiteIcon host={site.name} name={site.name} />
                    <span>{siteName(site.name)}</span>
                    {on ? (
                      <Check strokeWidth={3.4} aria-hidden="true" />
                    ) : (
                      <Plus strokeWidth={2.4} aria-hidden="true" />
                    )}
                  </button>
                )
              })}
            </div>
            {!shown.length && (
              <p className="mt-4 text-[17px]">
                {sites.length ? 'No site matches that.' : 'No sites yet.'}
              </p>
            )}
            <p className="mt-4 text-[15px] leading-snug">{DOMAIN_NOTE}</p>
          </div>
        ) : (
          !mine && (
            <p className="text-[17px]">
              {role === 'admin' ? 'An admin' : 'Staff'} can open every site, so there is nothing to
              pick here.
            </p>
          )
        )}

        {(!mine || changed) && (
          <div className="console-actions">
            <button
              type="button"
              className="console-button is-large flex-1"
              disabled={!changed || busy}
              onClick={save}
            >
              {busy ? 'Saving' : 'Save Changes'}
            </button>
            <button
              type="button"
              className="console-quiet is-large"
              disabled={!changed || busy}
              onClick={reset}
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </Panel>
  )
}
