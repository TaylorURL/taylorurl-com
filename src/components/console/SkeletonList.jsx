/** Placeholder bars shaped like a ranked list. */
export function SkeletonList({ rows = 5 }) {
  return (
    <ul className="console-ranked" aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <li key={row}>
          <span
            className="console-skeleton h-[38px]"
            style={{ width: `${Math.max(18, 100 - row * 17)}%` }}
          />
        </li>
      ))}
    </ul>
  )
}
