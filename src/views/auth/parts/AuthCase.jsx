import { useStatusFeed } from '@hooks/console/useStatusFeed'
import { CheckList } from '@components/kit/CheckList'
import { TYPE } from '@constants/kit/KitStyleConstants'

// The figures are live from the public status feed, not a mock-up.
const HOLDS = [
  {
    title: 'Live readers',
    body: 'Who is on the site this minute, and the page they are on.',
  },
  {
    title: 'Traffic',
    body: 'Pageviews, sessions and visitors over a day, a week, a month or a quarter.',
  },
  {
    title: 'Sources',
    body: 'Where readers arrive from, and which pages they land on.',
  },
  {
    title: 'Page speed',
    body: 'What the site scores on phones and on computers, measured on demand.',
  },
  {
    title: 'Uptime',
    body: 'Every check against the site, and every outage with how long it ran.',
  },
]

function average(sites) {
  if (!sites.length) return null
  return sites.reduce((sum, site) => sum + (site.uptime_30d ?? 100), 0) / sites.length
}

export default function AuthCase() {
  const { data } = useStatusFeed()
  const sites = data?.sites ?? []
  const up = sites.filter(site => site.status !== 'outage').length
  const uptime = average(sites)

  return (
    <div className="max-w-[30rem]">
      <h2 className={TYPE.h3}>Every figure for the site built for your business, in one place.</h2>
      <CheckList items={HOLDS} className="mt-6" />

      {/* Holds its height before the feed loads, so the page doesn't jump while someone types. */}

      <dl className="mt-8 grid grid-cols-2 gap-6">
        <div>
          <dt className={TYPE.small}>Sites up</dt>
          <dd className={`${TYPE.figure} mt-2`}>{sites.length ? `${up}/${sites.length}` : '—'}</dd>
        </div>
        <div>
          <dt className={TYPE.small}>Uptime, last 30 days</dt>
          <dd className={`${TYPE.figure} mt-2`}>
            {uptime === null ? '—' : `${uptime.toFixed(2)}%`}
          </dd>
        </div>
      </dl>
    </div>
  )
}
