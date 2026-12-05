import { useConsole } from '../lib/context'
import { BreakdownDonut, RankedBars } from '../../analytics/charts'
import { fullCount } from '../../analytics/lib/format'
import { ConsolePage, Panel, PanelFoot, PanelGrid, RankedList, SkeletonBox } from '../ui'
import { CHART_HEIGHT } from '../lib/tokens'

/**
 * Who the visitors are: where they are, to about the nearest large city, and
 * what they are reading on.
 *
 * These were two sections, one for the map and one for the machine, and each
 * was a screen holding two or four small cards over the same sessions. A
 * reader asking "who comes to my site" is asking both at once, and Places
 * beside Sources read as two doors marked "where from". So the six readings
 * sit on one page, two across, in the order a reader asks them: where, then
 * on what.
 *
 * The country comes from the browser's own timezone and the city from the
 * network edge that served the request, so neither is read from an address.
 */

// The ten busiest are what a bar chart can label without stacking two names on
// one tick, and the tail below them is a row of ones that carries nothing.
const CITIES_CHARTED = 10
// A bar and its label need this much to sit clear of the next one, and the
// floor keeps a window with two cities in it from drawing a chart the height of
// its own axis labels.
const CITY_ROW = 26
const CITIES_MIN_HEIGHT = 140

// Six browsers cover everything a site actually sees; the rest of the tail is
// one session apiece and a slice too thin to carry a colour.
const BROWSERS_CHARTED = 6

/**
 * A donut and the legend reading it are one figure, so they are held to the
 * width the pair needs.
 *
 * The chart is a fixed 124px and a legend row is a word against a percentage.
 * Given a half of the work region each, the percentage ends up a hand's width
 * from the name it belongs to and the card reads as mostly ground - which is
 * the same fault as a ranking stretched across a page, in a card half the size.
 */
function Breakdown({ children }) {
  return (
    <div className="px-5 py-4">
      <div className="mx-auto max-w-[19rem]">{children}</div>
    </div>
  )
}

export default function VisitorsPage() {
  const { detail, loading } = useConsole()

  const sessions = detail?.totals?.sessions || 0
  const countries = detail?.countries || []
  const cities = detail?.cities || []
  const devices = detail?.devices || []
  const browsers = detail?.browsers || []
  const systems = detail?.systems || []
  const languages = detail?.languages || []

  const bars = cities
    .slice(0, CITIES_CHARTED)
    .map(row => ({ name: row.city, sessions: row.sessions }))

  const nothingYet = (
    <p className="py-8 text-center text-[13px] text-paper-soft">
      No sessions recorded in this window.
    </p>
  )

  return (
    <ConsolePage>
      {/* Six readings of the same sessions, none of them more than a few rows
          long, so they sit two across: the two places on the first row, the
          two shares on the second, and the two rankings under them. Each keeps
          the height of what it holds, because a bar per city and a row per
          country are never the same number of rows. */}
      <PanelGrid>
        <Panel title="Countries" aside="sessions" className="self-start">
          <RankedList
            rows={countries}
            nameOf={row => row.country}
            valueOf={row => row.sessions}
            formatValue={fullCount}
            empty="No locations recorded in this window."
            loading={loading}
          />
        </Panel>

        <Panel title="Cities" aside="nearest network location" className="self-start">
          {loading ? (
            <SkeletonBox height={CITIES_MIN_HEIGHT} className="px-2 py-3" />
          ) : bars.length ? (
            <div className="px-2 py-3">
              <RankedBars
                rows={bars}
                height={Math.max(CITIES_MIN_HEIGHT, bars.length * CITY_ROW)}
              />
            </div>
          ) : (
            <p className="px-5 py-10 text-center text-[13px] text-paper-soft">
              No locations recorded in this window.
            </p>
          )}
        </Panel>

        <Panel title="Devices" aside="share of sessions">
          <Breakdown>
            {loading ? (
              <SkeletonBox height={CHART_HEIGHT.donut} className="px-0" />
            ) : devices.length ? (
              <BreakdownDonut rows={devices} total={sessions} />
            ) : (
              nothingYet
            )}
          </Breakdown>
        </Panel>

        <Panel title="Browsers" aside="share of sessions">
          <Breakdown>
            {loading ? (
              <SkeletonBox height={CHART_HEIGHT.donut} className="px-0" />
            ) : browsers.length ? (
              <BreakdownDonut rows={browsers.slice(0, BROWSERS_CHARTED)} total={sessions} />
            ) : (
              nothingYet
            )}
          </Breakdown>
        </Panel>

        <Panel title="Operating Systems" aside="sessions">
          <RankedList
            rows={systems}
            nameOf={row => row.name}
            valueOf={row => row.sessions}
            formatValue={fullCount}
            empty="No sessions recorded in this window."
            loading={loading}
          />
        </Panel>

        <Panel title="Languages" aside="sessions">
          <RankedList
            rows={languages}
            nameOf={row => row.name}
            valueOf={row => row.sessions}
            formatValue={fullCount}
            empty="No sessions recorded in this window."
            loading={loading}
          />
          <PanelFoot className="mt-auto">
            The browser&apos;s language, not the page&apos;s
          </PanelFoot>
        </Panel>
      </PanelGrid>
    </ConsolePage>
  )
}
