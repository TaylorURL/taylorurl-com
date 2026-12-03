import { Check } from 'lucide-react'
import { TYPE } from '../../constants/kit/KitStyleConstants'

/** A short list with a blue tick on each line. */
export function CheckList({ items, className = '' }) {
  return (
    <ul className={`space-y-3.5 ${className}`.trim()}>
      {items.map(item => {
        const title = typeof item === 'string' ? item : item.title
        return (
          <li key={title} className="flex gap-3">
            <span className="mt-[3px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--blue)] text-white">
              <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[17px] leading-[1.5] text-ink">{title}</span>
              {item.body && <span className={`${TYPE.small} mt-0.5 block`}>{item.body}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
