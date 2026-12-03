import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkRefit(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 3.5h12v4M3 3.5v11h4" />
      <rect x="8" y="8.5" width="13" height="12" />
      <path d="M8 12.5h13" />
    </svg>
  )
}
