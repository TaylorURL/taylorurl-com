import { ROW_HEIGHT } from '../../constants/console/ConsoleTokenConstants'

/**
 * Placeholder table rows. `cols` is a count, or a list of cell classes for tables that hide
 * columns as the page narrows, so the placeholder matches the visible columns.
 */
export function SkeletonRows({ cols, rows, height = ROW_HEIGHT.plain, lastHeight = height }) {
  const cells = Array.isArray(cols) ? cols : Array.from({ length: cols }, () => '')
  return Array.from({ length: rows }).map((_, row) => (
    <tr key={row} style={{ height: row === rows - 1 ? lastHeight : height }} aria-hidden="true">
      {cells.map((cell, at) => (
        <td key={at} className={cell}>
          <span
            aria-hidden="true"
            className="block h-3 w-full max-w-[9rem] animate-pulse bg-[color:var(--wash-accent)]"
          />
        </td>
      ))}
    </tr>
  ))
}
