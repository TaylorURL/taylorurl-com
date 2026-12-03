import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkSquare(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 4.5h18v3H3z" />
      <path d="M10 7.5h4v13h-4z" />
      <path d="M10 12h4M10 16h4" />
    </svg>
  )
}
