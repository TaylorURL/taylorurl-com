import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { CARD, TYPE } from '../../constants/kit/KitStyleConstants'

/** A link card: an optional small line on top, a title, a sentence, and a corner arrow. */
export function LinkCard({ to, href, title, body, meta, className = '' }) {
  const inner = (
    <>
      <span className="flex items-start justify-between gap-4">
        <span className={TYPE.label}>{meta}</span>
        <ArrowUpRight
          className="h-[18px] w-[18px] shrink-0 text-ink-mute transition-[transform,color] duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </span>
      <span className={`${TYPE.h3} ${meta ? 'mt-4' : '-mt-1'} block pr-6`}>{title}</span>
      {body && <span className={`${TYPE.small} mt-3 block`}>{body}</span>}
    </>
  )
  const style = `${CARD} group flex h-full flex-col p-8 lg:p-10 ${className}`.trim()
  return to ? (
    <Link to={to} className={style}>
      {inner}
    </Link>
  ) : (
    <a href={href} className={style}>
      {inner}
    </a>
  )
}
