import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { useToast } from '@hooks/chrome/useToast'
import { Panel } from '../../../../components/console/Panel'
import { SiteIcon } from '../../../../components/console/SiteIcon'
import { DOMAIN_NOTE } from '../../../../constants/console/RosterConstants'
import { personName } from '../../../../utils/console/AdminRosterUtility'
import { siteName } from '../../../../utils/console/SiteNameUtility'

/** One site: whose it is and who can open it. Nothing is sent until Save Changes. */
export function SitePanel({ site, people, acting, act, onClose }) {
  const owned = site.owner?.profile_id || ''
  const [picked, setPicked] = useState(null)
  const [taken, setTaken] = useState([])
  const toast = useToast()
  const owner = picked ?? owned

  const key = `site:${site.site_id}`
  const busy = acting === key
  const changed = owner !== owned || taken.length > 0
  const origins = site.origins || []
  const nameOf = member =>
    people.find(person => person.profile_id === member.profile_id)?.full_name || member.email

  const save = async () => {
    const changes = [
      ...(owner === owned
        ? []
        : [{ action: 'set_owner', site_id: site.site_id, profile_id: owner || null }]),
      ...taken.map(profile_id => ({ action: 'revoke', site_id: site.site_id, profile_id })),
    ]
    for (const change of changes) {
      if (!(await act(change, key))) return
    }
    setPicked(null)
    setTaken([])
    toast(`${siteName(site.name)} is saved.`, 'success')
  }

  return (
    <Panel color="blue" busy={busy}>
      <div className="console-form flex-1">
        <header className="console-pick-head">
          <SiteIcon host={site.name} name={site.name} className="is-large" />
          <div>
            <h2>{siteName(site.name)}</h2>
            {siteName(site.name) !== site.name && <p>{site.name}</p>}
          </div>
          <button
            type="button"
            className="console-quiet is-round console-back"
            aria-label="Back to Sites"
            onClick={onClose}
          >
            <X className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </header>

        <div>
          <label className="console-label" htmlFor="site-owner">
            Owner
          </label>
          <select
            id="site-owner"
            className="console-select"
            value={owner}
            disabled={busy}
            onChange={event => setPicked(event.target.value)}
          >
            <option value="">Nobody</option>
            {people.map(person => (
              <option key={person.profile_id} value={person.profile_id}>
                {personName(person)}
              </option>
            ))}
          </select>
        </div>

        <div role="group" aria-labelledby="site-readers">
          <span className="console-label" id="site-readers">
            Who can open it
          </span>
          {site.members.length ? (
            <div className="grid gap-2">
              {site.members.map(member => {
                const on = !taken.includes(member.profile_id)
                return (
                  <button
                    key={member.profile_id}
                    type="button"
                    className="console-toggle"
                    aria-pressed={on}
                    disabled={busy}
                    title={member.source === 'domain' ? 'Joined by their email domain' : undefined}
                    onClick={() =>
                      setTaken(now =>
                        on
                          ? [...now, member.profile_id]
                          : now.filter(id => id !== member.profile_id)
                      )
                    }
                  >
                    <span>
                      <span className="block text-[17px]">{nameOf(member)}</span>
                      {nameOf(member) !== member.email && (
                        <span className="block font-medium">{member.email}</span>
                      )}
                    </span>
                    {on ? (
                      <Check strokeWidth={3.4} aria-hidden="true" />
                    ) : (
                      <Plus strokeWidth={2.4} aria-hidden="true" />
                    )}
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="text-[17px]">Nobody yet. Add somebody from their own page in People.</p>
          )}
          <p className="mt-4 text-[15px] leading-snug">{DOMAIN_NOTE}</p>
        </div>

        <dl>
          <div className="console-metric">
            <dt>Site key</dt>
            <dd className="console-code">{site.site_key}</dd>
          </div>
          <div className="console-metric">
            <dt>Counted at</dt>
            <dd>
              {origins.length} {origins.length === 1 ? 'address' : 'addresses'}
            </dd>
          </div>
        </dl>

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
            onClick={() => {
              setPicked(null)
              setTaken([])
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </Panel>
  )
}
