import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkIndex(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" />
      <rect x="13.5" y="3.5" width="7" height="7" />
      <rect x="3.5" y="13.5" width="7" height="7" />
      <rect x="13.5" y="13.5" width="7" height="7" />
    </svg>
  )
}
