import { SkeletonBar } from './SkeletonBar'

/** Placeholder rows shaped like a ranked list. */
export function SkeletonList({ rows = 5 }) {
  return (
    <ul className="flex flex-col gap-px p-2" aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <li key={row} className="flex items-center justify-between gap-3 px-3 py-1.5">
          <SkeletonBar className={row % 2 ? 'w-40' : 'w-28'} />
          <SkeletonBar className="w-10 flex-shrink-0" />
        </li>
      ))}
    </ul>
  )
}
