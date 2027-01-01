import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { bucketLabel, bucketTitle, fullCount } from '../../utils/analytics/AnalyticsFormatUtility'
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

/**
 * Pageviews as the filled area and sessions as the line: sessions are always smaller, so two areas
 * would hide one. The frame reserves the box before recharts measures the container.
 */
export function TrafficChart({ series, grain, fill }) {
  return (
    <div {...frame(fill, CHART_HEIGHT.traffic)}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={series}
          margin={{ top: 8, right: CHART_INSET, bottom: 0, left: CHART_INSET }}
        >
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="bucket"
            tickFormatter={value => bucketLabel(value, grain)}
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
                  title={bucketTitle(label, grain)}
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
            dataKey="pageviews"
            name="Pageviews"
            stroke="var(--accent)"
            strokeWidth={2}
            fill="var(--accent)"
            fillOpacity={0.1}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={ANIMATE}
          />
          <Line
            type="monotone"
            dataKey="sessions"
            name="Sessions"
            stroke="var(--paper-ink)"
            strokeWidth={1.75}
            strokeDasharray="4 4"
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={ANIMATE}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
