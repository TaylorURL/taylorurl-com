import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkChip(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="6.5" y="6.5" width="11" height="11" />
      <path d="M9.5 2.5v4M14.5 2.5v4M9.5 17.5v4M14.5 17.5v4" />
      <path d="M2.5 9.5h4M2.5 14.5h4M17.5 9.5h4M17.5 14.5h4" />
      <path d="M10 10h4v4h-4z" />
    </svg>
  )
}
