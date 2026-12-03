/** Placeholder box held at the chart's `height` so nothing moves when data arrives. */
export function SkeletonBox({ height, className = '' }) {
  return (
    <div className={`px-5 py-4 ${className}`}>
      <span
        aria-hidden="true"
        className="block w-full animate-pulse rounded-[var(--r-tiny)] bg-paper-soft/15"
        style={{ height }}
      />
    </div>
  )
}
