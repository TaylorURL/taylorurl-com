import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkGauge(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M9.5 3.5h5" />
      <path d="M12 3.5v2" />
      <circle cx="12" cy="13" r="7.5" />
      <path d="M12 13l3.5-3.5" />
    </svg>
  )
}
