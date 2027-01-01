import { useMemo, useState } from 'react'
import { useSession } from '@hooks/sessions/useSession'
import { useConsole } from '@hooks/console/useConsole'
import { useSpeedFeed } from '@hooks/console/useSpeedFeed'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { PageHead } from '../../../../components/console/PageHead'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { Segmented } from '../../../../components/console/Segmented'
import { SiteIcon } from '../../../../components/console/SiteIcon'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { StatCard } from '../../../../components/console/StatCard'
import { CATEGORIES, STRATEGIES } from '../../../../constants/console/SpeedConstants'
import { siteName } from '../../../../utils/console/SiteNameUtility'
import { band, since } from '../../../../utils/console/SpeedUtility'
import { SpeedReading } from '../../parts/SpeedReading'
import { SpeedScore } from '../../parts/SpeedScore'

// Lighthouse's own names for its bands, each on its colour.
const BANDS = [
  { tone: 'good', label: 'Fast', range: '90 to 100', color: 'green' },
  { tone: 'warn', label: 'Could be faster', range: '50 to 89', color: 'yellow' },
  { tone: 'bad', label: 'Slow', range: 'under 50', color: 'red' },
]

const ROW = '[--row:50px_minmax(0,1fr)_auto] lg:[--row:50px_minmax(0,1fr)_repeat(4,92px)_112px]'

function Bands({ sites, device, loading }) {
  const scores = sites.map(site => site.readings?.[device]?.performance)
  const unmeasured = scores.filter(score => score === null || score === undefined).length
  return (
    <div className="console-stats" style={{ '--cols': 3 }} aria-busy={loading}>
      {BANDS.map(one => {
        const count = scores.filter(score => band(score) === one.tone).length
        return (
          <StatCard
            key={one.tone}
            label={one.label}
            value={count}
            caption={`${count === 1 ? 'site' : 'sites'} scoring ${one.range}${
              one.tone === 'good' && unmeasured ? `, ${unmeasured} not measured yet` : ''
            }`}
            color={count || one.tone === 'good' ? one.color : undefined}
            loading={loading}
          />
        )
      })}
    </div>
  )
}

function SiteRow({ site, device, measuring, measure }) {
  const reading = site.readings?.[device]
  const busy = measuring === site.site_id
  return (
    <li className={`console-row ${ROW}`}>
      <SiteIcon host={site.name} name={site.name} className="is-large" />
      <span>
        <b title={site.name}>{siteName(site.name)}</b>
        <small>
          {reading?.fetched_at ? `Measured ${since(reading.fetched_at)}` : 'Not measured yet'}
        </small>
      </span>
      <span className="col-span-3 grid grid-cols-4 gap-1.5 lg:col-span-4">
        {CATEGORIES.map(category => (
          <span key={category.key} className="grid justify-items-center gap-1 lg:block">
            <SpeedScore value={reading?.[category.key]} name={category.label} />
            <span className="text-center text-[14px] leading-tight lg:hidden" aria-hidden="true">
              {category.label}
            </span>
          </span>
        ))}
      </span>
      <button
        type="button"
        onClick={() => measure(site.site_id)}
        disabled={busy}
        className="console-quiet col-start-3 row-start-1 lg:col-start-auto lg:row-start-auto lg:w-full"
      >
        {busy ? 'Measuring' : 'Measure'}
      </button>
    </li>
  )
}

export default function VitalsView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const {
    sites: read,
    error,
    loading,
    measuring,
    measure,
  } = useSpeedFeed({
    token,
    enabled: Boolean(token),
  })
  const { siteIds, siteId, scopePicker } = useConsole()
  // Filtered by the chosen site IDs, not the window's rows: those empty during every
  // window change and would blank the list.
  const sites = useMemo(() => {
    if (!siteIds.length) return read
    const held = new Set(siteIds)
    return read.filter(site => held.has(site.site_id))
  }, [read, siteIds])
  // Branch on the ID, not the found row: rows are empty until readings land, which
  // would flash the account-wide list first.
  const site = siteId ? sites.find(row => row.site_id === siteId) : null
  const [device, setDevice] = useState('mobile')

  const head = (
    <PageHead title="Speed">
      {!siteId && (
        <Segmented
          label="Device"
          value={device}
          onPick={setDevice}
          options={STRATEGIES.map(strategy => ({ value: strategy.key, label: strategy.label }))}
        />
      )}
      {scopePicker}
    </PageHead>
  )

  if (error && !read.length) {
    return (
      <>
        {head}
        <SectionNotice title="The Speed Readings Did Not Load">{error}</SectionNotice>
      </>
    )
  }

  return (
    <>
      {head}
      <ConsoleError>{error}</ConsoleError>
      {siteId ? (
        <SpeedReading
          site={site}
          siteId={siteId}
          loading={loading}
          measuring={measuring}
          measure={measure}
        />
      ) : (
        <>
          <Bands sites={sites} device={device} loading={loading} />
          {loading ? (
            <SkeletonRows rows={8} />
          ) : sites.length ? (
            <div>
              <div
                className={`hidden px-2 !pr-[18px] pb-2 text-[15px] text-paper-soft lg:grid lg:gap-x-[14px] ${ROW} [grid-template-columns:var(--row)]`}
                aria-hidden="true"
              >
                <span className="col-span-2">
                  {STRATEGIES.find(one => one.key === device).conditions}
                </span>
                {CATEGORIES.map(category => (
                  <span key={category.key}>{category.label}</span>
                ))}
                <span />
              </div>
              <ul className="console-rows">
                {sites.map(one => (
                  <SiteRow
                    key={one.site_id}
                    site={one}
                    device={device}
                    measuring={measuring}
                    measure={measure}
                  />
                ))}
              </ul>
            </div>
          ) : (
            <p className="console-none">No sites are linked to this account yet.</p>
          )}
        </>
      )}
    </>
  )
}
