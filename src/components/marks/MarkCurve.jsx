import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkCurve(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 4.5v15h18" />
      <path d="M6 16l4-5 3.5 3L21 6.5" />
      <path d="M17.5 6.5H21V10" />
    </svg>
  )
}
