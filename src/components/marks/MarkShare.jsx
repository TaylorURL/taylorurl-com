import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkShare(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <circle cx="18" cy="6" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <path d="M8 11l8-4M8 13l8 4" />
    </svg>
  )
}
