import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkDevice(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="7" y="2.5" width="10" height="19" />
      <path d="M7 6.5h10M7 17.5h10" />
      <path d="M10.5 12h3" />
    </svg>
  )
}
