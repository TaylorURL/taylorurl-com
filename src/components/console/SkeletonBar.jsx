/** One pulsing placeholder bar, sized by `className` and `height`. */
export function SkeletonBar({ className = '', height = 'h-3' }) {
  return (
    <span
      aria-hidden="true"
      className={`block ${height} animate-pulse rounded-[var(--r-tiny)] bg-paper-soft/15 ${className}`}
    />
  )
}
