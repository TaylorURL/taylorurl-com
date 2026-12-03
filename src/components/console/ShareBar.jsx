/** A share bar behind a table figure, so a column of numbers reads as a ranking. */
export function ShareBar({ value, peak }) {
  return (
    <span
      aria-hidden="true"
      className="mt-2 block h-1 rounded-[var(--r-tiny)] bg-[color:var(--paper-hairline)]"
    >
      <span
        className="block h-full rounded-[var(--r-tiny)] bg-accent transition-[width] duration-150 ease-out-soft"
        style={{ width: `${peak ? Math.max(2, (value / peak) * 100) : 0}%` }}
      />
    </span>
  )
}
