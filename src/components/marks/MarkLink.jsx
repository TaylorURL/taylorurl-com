import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkLink(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M9.5 15a5 5 0 010-7l3.5-3.5a5 5 0 017 7L18 13.5" />
      <path d="M14.5 9a5 5 0 010 7l-3.5 3.5a5 5 0 01-7-7L6 10.5" />
    </svg>
  )
}
