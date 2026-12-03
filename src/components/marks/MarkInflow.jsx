import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkInflow(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 5h6.5l3.5 7-3.5 7H3" />
      <path d="M13 12h8" />
      <path d="M17.5 8.5L21 12l-3.5 3.5" />
    </svg>
  )
}
