import {
  Area,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatInstant } from '@lib/utils/time/ZoneUtility.js'
import { fullCount } from '../../utils/analytics/AnalyticsFormatUtility'
import { ChartTooltip } from './ChartTooltip'
import {
  ANIMATE,
  AXIS,
  CHART_HEIGHT,
  CHART_INSET,
  COUNT_AXIS,
  EDGE,
  GRID,
} from '../../constants/charts/ChartKitConstants'
import { frame } from '../../utils/charts/ChartFrameUtility'

/** The clock a point is labelled with, at the grain the range came back at. */
function clockLabel(at, step) {
  if (step <= 60) return formatInstant(at, { hour: 'numeric', minute: '2-digit' })
  return formatInstant(at, { weekday: 'short', hour: 'numeric' })
}

function tickLabel(at, step) {
  if (step <= 60) return formatInstant(at, { hour: 'numeric' })
  return formatInstant(at, { month: 'short', day: 'numeric' })
}

/** Visitors on the sites at once across the window, one reading per step of the record. */
export function LiveHistoryChart({ points, step, fill }) {
  return (
    <div {...frame(fill, CHART_HEIGHT.live)}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={points}
          margin={{ top: 8, right: CHART_INSET, bottom: 0, left: CHART_INSET }}
        >
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="at"
            tickFormatter={value => tickLabel(value, step)}
            tick={AXIS}
            tickLine={false}
            axisLine={{ stroke: EDGE }}
            minTickGap={24}
          />
          <YAxis {...COUNT_AXIS} />
          <Tooltip
            cursor={{ stroke: EDGE }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <ChartTooltip
                  title={clockLabel(label, step)}
                  rows={payload.map(entry => ({
                    label: entry.name,
                    value: fullCount(entry.value),
                    color: entry.color,
                  }))}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="live"
            name="On at once"
            stroke="var(--accent)"
            strokeWidth={2}
            fill="var(--accent)"
            fillOpacity={0.1}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={ANIMATE}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
