import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkReach(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 8.5h18v11H3z" />
      <path d="M3 8.5l9-5 9 5" />
    </svg>
  )
}
