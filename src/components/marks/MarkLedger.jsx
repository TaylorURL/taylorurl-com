import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkLedger(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" />
      <path d="M3.5 8.5h17" />
      <path d="M7 12.5h4M7 16.5h4" />
      <path d="M16 17.5v-5.5l-2 2M16 12l2 2" />
    </svg>
  )
}
