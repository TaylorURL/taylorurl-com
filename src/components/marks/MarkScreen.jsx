import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkScreen(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="3" y="4" width="18" height="12" />
      <path d="M12 16v4.5M7.5 20.5h9" />
      <path d="M6.5 8h5M6.5 11h8" />
    </svg>
  )
}
