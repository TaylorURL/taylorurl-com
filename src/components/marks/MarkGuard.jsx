import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkGuard(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 4.5h18v6" />
      <path d="M3 4.5v15h7" />
      <path d="M16 10.5l4.5 2v3.5L16 20.5l-4.5-4.5V12.5z" />
    </svg>
  )
}
