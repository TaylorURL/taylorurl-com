import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkFrame(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="3" y="4.5" width="18" height="15" />
      <path d="M3 9h18" />
      <path d="M6.5 12.5h7M6.5 15.5h9" />
    </svg>
  )
}
