import { Avatar } from '../../../../components/console/Avatar'
import { Badge } from '../../../../components/console/Badge'
import { SiteIcon } from '../../../../components/console/SiteIcon'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { ACCOUNT_ROLES, ROLE_TONE } from '../../../../constants/console/RosterConstants'
import { personName } from '../../../../utils/console/AdminRosterUtility'
import { siteName } from '../../../../utils/console/SiteNameUtility'

// As many marks as fit beside a role before the count says the rest.
const MARKS = 4

function Held({ person }) {
  const held = person.memberships
  if (person.role !== 'client') return <span className="font-semibold">Every site</span>
  if (!held.length) return <Badge tone="warn">No Site</Badge>
  return (
    <span className="console-sites-held">
      {held.slice(0, MARKS).map(row => (
        <span key={row.site_id} title={siteName(row.name)}>
          <SiteIcon host={row.name} name={row.name} />
        </span>
      ))}
      {held.length === 1 && <span className="hidden sm:block">{siteName(held[0].name)}</span>}
      {held.length > MARKS && <span>{held.length - MARKS} more</span>}
    </span>
  )
}

export function PeopleList({ people, whole, current, loading, onPick }) {
  if (loading) return <SkeletonRows rows={8} />
  if (!people.length) {
    return <p className="console-none">{whole ? 'Nobody matches that.' : 'No accounts yet.'}</p>
  }
  return (
    <ul className="console-rows">
      {people.map(person => (
        <li key={person.profile_id}>
          <button
            type="button"
            className="console-row [--row:50px_minmax(0,1fr)_auto] sm:[--row:50px_minmax(0,1.3fr)_88px_minmax(0,1fr)]"
            aria-current={person.profile_id === current || undefined}
            onClick={() => onPick(person.profile_id)}
          >
            <Avatar name={personName(person)} />
            <span>
              <b>{personName(person)}</b>
              {person.full_name && <small>{person.email}</small>}
            </span>
            <span className="hidden sm:block">
              <Badge tone={ROLE_TONE[person.role]}>
                {ACCOUNT_ROLES.find(role => role.value === person.role)?.label ?? person.role}
              </Badge>
            </span>
            <Held person={person} />
          </button>
        </li>
      ))}
    </ul>
  )
}
