import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkArea(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M12 3.5a5.5 5.5 0 00-5.5 5.5c0 4 5.5 9 5.5 9s5.5-5 5.5-9A5.5 5.5 0 0012 3.5z" />
      <circle cx="12" cy="9" r="1.5" />
      <path d="M3 20.5h18" />
    </svg>
  )
}
