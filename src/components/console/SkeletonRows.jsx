/** Placeholder rows, the height of the rows they stand in for. */
export function SkeletonRows({ rows = 6, height = 66 }) {
  return (
    <ul className="console-rows" aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <li key={row} className="console-row is-waiting" style={{ minHeight: height }} />
      ))}
    </ul>
  )
}
