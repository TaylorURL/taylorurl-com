import { Plus } from 'lucide-react'
import { CARD, TYPE } from '../../constants/kit/KitStyleConstants'

/** Questions that open on tap. Native `<details>`, so they work without scripts and search engines read every answer. */
export function Questions({ items, className = '' }) {
  return (
    <div className={`space-y-2.5 ${className}`.trim()}>
      {items.map(({ q, a }) => (
        <details key={q} className={`${CARD} wa-faq group px-7 sm:px-9`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-[18px] font-normal leading-[1.4] tracking-[-0.01em] text-ink sm:text-[20px] [&::-webkit-details-marker]:hidden">
            <span>{q}</span>
            <Plus
              className="h-5 w-5 shrink-0 text-ink transition-transform duration-300 ease-out-soft group-open:rotate-45"
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </summary>
          <div className={`${TYPE.body} -mt-1 pb-6 [&_p+p]:mt-3`}>
            {typeof a === 'string' ? <p>{a}</p> : a}
          </div>
        </details>
      ))}
    </div>
  )
}
