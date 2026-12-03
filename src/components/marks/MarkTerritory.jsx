import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkTerritory(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 6.5l6-2.5 6 2.5 6-2.5v14l-6 2.5-6-2.5-6 2.5z" />
      <path d="M9 4v14M15 6.5v14" />
    </svg>
  )
}
