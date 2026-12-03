import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkTrade(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3.5 3.5h17v8h-17z" />
      <path d="M7 7.5h10" />
      <path d="M12 11.5v9" />
      <path d="M8 20.5h8" />
    </svg>
  )
}
