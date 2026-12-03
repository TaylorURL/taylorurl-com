import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkRule(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3.5 20.5V3.5l17 17z" />
      <path d="M7 17h2M7 13.5h2M10.5 17h2" />
    </svg>
  )
}
