import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkDials(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 7.5h4.5M13.5 7.5h7.5" />
      <circle cx="10.5" cy="7.5" r="3" />
      <path d="M3 16.5h6.5M15.5 16.5h5.5" />
      <circle cx="12.5" cy="16.5" r="3" />
    </svg>
  )
}
