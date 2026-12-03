import { TYPE } from '../../constants/kit/KitStyleConstants'

/** Label/value pairs across one panel: the facts under a case study. */
export function FactRow({ items, className = '' }) {
  return (
    <dl
      className={`grid grid-cols-2 gap-6 rounded-[16px] bg-[var(--card)] px-6 py-5 sm:grid-cols-4 ${className}`.trim()}
    >
      {items.map(({ label, value, href }) => (
        <div key={label} className="min-w-0">
          <dt className={TYPE.small}>{label}</dt>
          <dd className="mt-0.5 truncate text-[16px] font-medium text-ink">
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-[color:var(--link)] hover:text-ink"
              >
                {value}
              </a>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
