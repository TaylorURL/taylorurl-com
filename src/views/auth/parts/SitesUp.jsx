import { useStatusFeed } from '@hooks/console/useStatusFeed'

/** One line from the public status feed. It holds its height, so nothing moves when the figures land. */
export default function SitesUp() {
  const { data } = useStatusFeed()
  const sites = data?.sites ?? []
  const up = sites.filter(site => site.status !== 'outage').length
  const uptime = sites.reduce((sum, site) => sum + (site.uptime_30d ?? 100), 0) / sites.length

  return (
    <p className="tu-auth-up">
      {sites.length > 0 && (
        <>
          <b>
            {up} of {sites.length} sites up.
          </b>{' '}
          {uptime.toFixed(2)}% uptime, last 30 days.
        </>
      )}
    </p>
  )
}
