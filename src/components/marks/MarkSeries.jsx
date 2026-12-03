import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkSeries(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M7.5 6.5h13v14h-13z" />
      <path d="M5 4.5v14M3.5 6.5v10" />
      <path d="M10.5 11h7M10.5 15h4" />
    </svg>
  )
}
