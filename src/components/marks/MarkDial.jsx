import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkDial(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="3" y="3.5" width="5" height="5" />
      <rect x="16" y="15.5" width="5" height="5" />
      <path d="M8 8.5l8 7" />
    </svg>
  )
}
