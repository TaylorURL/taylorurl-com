import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkAt(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M15.5 12v2.5a2.5 2.5 0 005 0V12a8.5 8.5 0 10-4.5 7.5" />
    </svg>
  )
}
