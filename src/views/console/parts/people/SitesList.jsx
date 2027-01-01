import { Badge } from '../../../../components/console/Badge'
import { SiteIcon } from '../../../../components/console/SiteIcon'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { personName } from '../../../../utils/console/AdminRosterUtility'
import { siteName } from '../../../../utils/console/SiteNameUtility'

export function SitesList({ sites, whole, current, loading, onPick }) {
  if (loading) return <SkeletonRows rows={8} />
  if (!sites.length) {
    return <p className="console-none">{whole ? 'No site matches that.' : 'No sites yet.'}</p>
  }
  return (
    <ul className="console-rows">
      {sites.map(site => (
        <li key={site.site_id}>
          <button
            type="button"
            className="console-row [--row:50px_minmax(0,1fr)_auto] sm:[--row:50px_minmax(0,1.2fr)_minmax(0,1fr)_84px]"
            aria-current={site.site_id === current || undefined}
            onClick={() => onPick(site.site_id)}
          >
            <SiteIcon host={site.name} name={site.name} className="is-large" />
            <span>
              <b>{siteName(site.name)}</b>
              <small>{site.name}</small>
            </span>
            {site.owner ? (
              <span className="hidden truncate font-semibold sm:block" title={site.owner.email}>
                {personName(site.owner)}
              </span>
            ) : (
              <Badge tone="warn">No Owner</Badge>
            )}
            <small className="is-end hidden sm:block">
              {site.members.length ? `${site.members.length} can open` : 'Nobody in'}
            </small>
          </button>
        </li>
      ))}
    </ul>
  )
}
