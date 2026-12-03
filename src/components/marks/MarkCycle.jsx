import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkCycle(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M4 10V5.5h13" />
      <path d="M14 2.5l3 3-3 3" />
      <path d="M20 14v4.5H7" />
      <path d="M10 15.5l-3 3 3 3" />
    </svg>
  )
}
