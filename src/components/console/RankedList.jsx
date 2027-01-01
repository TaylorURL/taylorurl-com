import { SkeletonList } from './SkeletonList'

/** A ranked list where each row's background fills to its share of the top value. */
export function RankedList({ rows, nameOf, valueOf, formatValue, empty, loading }) {
  // While loading, show placeholders rather than the empty message, which would be a false finding.
  if (loading) return <SkeletonList rows={5} />
  if (!rows.length) return <p className="console-none">{empty}</p>
  const peak = Math.max(1, ...rows.map(valueOf))
  return (
    <ul className="console-ranked">
      {rows.map(row => (
        <li key={nameOf(row)}>
          <span
            aria-hidden="true"
            className="console-ranked-fill"
            style={{ width: `${Math.max(1, (valueOf(row) / peak) * 100)}%` }}
          />
          <span className="truncate" title={nameOf(row)}>
            {nameOf(row)}
          </span>
          <span className="console-ranked-value">{formatValue(valueOf(row))}</span>
        </li>
      ))}
    </ul>
  )
}
