import { SkeletonList } from './SkeletonList'

/**
 * A ranked list where each row's background fills to its share of the top value.
 * `dense` tightens the rows; `expected` is the placeholder row count while loading.
 */
export function RankedList({
  rows,
  nameOf,
  valueOf,
  formatValue,
  empty,
  loading,
  expected = 5,
  dense,
}) {
  // While loading, show placeholders rather than the empty message, which would be a false finding.
  if (loading) return <SkeletonList rows={expected} />
  if (!rows.length) {
    return <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{empty}</p>
  }
  const peak = Math.max(1, ...rows.map(valueOf))
  return (
    <ul className="flex flex-col gap-px p-2">
      {rows.map(row => (
        <li
          key={nameOf(row)}
          className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-[var(--console-radius-sm)] px-3 text-[13px] transition-colors duration-150 ease-out-soft hover:bg-[color:var(--console-row-hover)] ${dense ? 'py-1' : 'py-1.5'}`}
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 rounded-[var(--console-radius-sm)] bg-[color:var(--wash-accent)] transition-[width] duration-300 ease-out-soft"
            style={{ width: `${Math.max(1.5, (valueOf(row) / peak) * 100)}%` }}
          />
          <span className="relative truncate">{nameOf(row)}</span>
          <span className="relative flex-shrink-0 font-mono tabular-nums text-paper-soft">
            {formatValue(valueOf(row))}
          </span>
        </li>
      ))}
    </ul>
  )
}
