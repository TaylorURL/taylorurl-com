import { SkeletonBar } from './SkeletonBar'

/** Placeholder rows shaped like a ranked list. */
export function SkeletonList({ rows = 5 }) {
  return (
    <ul className="console-ranked" aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <li key={row}>
          <SkeletonBar className={row % 2 ? 'w-40' : 'w-28'} />
          <SkeletonBar className="w-10 flex-shrink-0" />
        </li>
      ))}
    </ul>
  )
}
