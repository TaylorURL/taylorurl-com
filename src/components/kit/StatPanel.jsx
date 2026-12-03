import { TYPE } from '../../constants/kit/KitStyleConstants'

/** A row of short figures in one rounded panel: the speed, the weeks, the rating. */
export function StatPanel({ items, className = '' }) {
  return (
    <dl
      className={`wa-stagger grid grid-cols-2 gap-x-6 gap-y-10 rounded-[15px] bg-[var(--card)] px-6 py-8 sm:rounded-[25px] sm:px-14 sm:py-14 lg:grid-cols-4 ${className}`.trim()}
    >
      {items.map(({ value, label }) => (
        <div key={label}>
          <dt className="sr-only">{label}</dt>
          <dd>
            <span className={`${TYPE.figure} block`}>{value}</span>
            <span className={`${TYPE.small} mt-3 block`}>{label}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
