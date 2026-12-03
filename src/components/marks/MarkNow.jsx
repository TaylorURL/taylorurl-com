import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkNow(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <circle cx="12" cy="12" r="2.5" />
      <path d="M7.5 5.5a8.5 8.5 0 000 13M16.5 18.5a8.5 8.5 0 000-13" />
    </svg>
  )
}
