import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkStack(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M7 4.5h10" />
      <path d="M5 8h14" />
      <rect x="3" y="11.5" width="18" height="9" />
    </svg>
  )
}
