import { Link } from 'react-router-dom'
import { useConsole } from '@hooks/console/useConsole'
import { useSpeedFeed } from '@hooks/console/useSpeedFeed'
import { BigFigure } from '../../../../components/console/BigFigure'
import { Panel } from '../../../../components/console/Panel'
import { Track } from '../../../../components/console/Track'

const GOOD = 90
const FAIR = 50

const mean = list => Math.round(list.reduce((sum, one) => sum + one, 0) / list.length)

/** Google's speed score on a phone, averaged where more than one site is showing. */
export function SpeedBlock() {
  const { token, siteIds, role, overview } = useConsole()
  const { sites, error, loading } = useSpeedFeed({ token, enabled: Boolean(token) })
  const held = siteIds.length ? sites.filter(site => siteIds.includes(site.site_id)) : sites
  const scores = held
    .map(site => site.readings?.mobile?.performance)
    .filter(score => typeof score === 'number')
  const score = scores.length ? mean(scores) : null
  const color = score === null ? 'blue' : score >= GOOD ? 'green' : score >= FAIR ? 'navy' : 'red'
  const says =
    score === null
      ? error && !sites.length
        ? 'The reading did not arrive. It is asked for again in a minute.'
        : 'Not measured yet.'
      : `${score >= GOOD ? 'Fast' : score >= FAIR ? 'Could be faster' : 'Slow'}, out of 100${
          scores.length > 1 ? `, across ${scores.length} sites` : ''
        }`

  // Until the role is read this could be the studio's money block, so it names neither.
  if (!role && overview?.loading) {
    return (
      <Panel color="green" span={3} busy>
        <div className="mt-10">
          <BigFigure loading />
        </div>
      </Panel>
    )
  }

  return (
    <Panel color={color} span={3} title="Phone speed" busy={loading}>
      <div className="mt-1">
        <BigFigure value={score ?? '—'} loading={loading} />
      </div>
      {!loading && <p className="mb-5 mt-4 text-[17px]">{says}</p>}
      {score !== null && <Track share={score} />}
      <div className="console-actions">
        <Link className="console-quiet" to="/console/vitals">
          See Speed
        </Link>
      </div>
    </Panel>
  )
}
