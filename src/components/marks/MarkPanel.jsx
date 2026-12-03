import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkPanel(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 4.5h18v5H3z" />
      <path d="M6.5 6.5h6" />
      <path d="M5.5 15l4 4 9-9" />
    </svg>
  )
}
