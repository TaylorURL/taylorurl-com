import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkPulse(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 12h4l2-6 3 12 2-6h7" />
    </svg>
  )
}
