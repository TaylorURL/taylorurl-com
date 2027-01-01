import { fullCount } from '../../utils/analytics/AnalyticsFormatUtility'

/**
 * A column a week, split by site. `series` is `{key, name, color}` from the bottom up, and a week is
 * `{key, name, total, parts}` with `parts` in the same order.
 */
export function WeeksChart({ weeks, series }) {
  const peak = Math.max(1, ...weeks.map(week => week.total))
  return (
    <>
      {series.length > 1 && (
        <div className="console-legend">
          {series.map(one => (
            <span key={one.key}>
              <i aria-hidden="true" style={{ '--series': one.color }} />
              {one.name}
            </span>
          ))}
        </div>
      )}
      <ol className="console-weeks">
        {weeks.map(week => (
          <li key={week.key} title={`${week.name}: ${fullCount(week.total)}`}>
            <small>{fullCount(week.total)}</small>
            <span className="sr-only">{week.name}</span>
            <span
              className="console-weeks-stack"
              aria-hidden="true"
              style={{ height: `${(week.total / peak) * 88}%` }}
            >
              {week.parts.map((value, at) =>
                value ? (
                  <i
                    key={series[at].key}
                    style={{ flex: `${value} 0 0`, '--series': series[at].color }}
                  />
                ) : null
              )}
            </span>
          </li>
        ))}
      </ol>
      <div className="console-axis" aria-hidden="true">
        <span>{weeks[0].name}</span>
        <span>{weeks[Math.floor(weeks.length / 2)].name}</span>
        <span>This week</span>
      </div>
    </>
  )
}
