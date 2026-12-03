import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkAccess(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <circle cx="8.5" cy="8" r="3" />
      <path d="M3 20.5c0-3.5 2.5-5.5 5.5-5.5s5.5 2 5.5 5.5" />
      <path d="M15.5 6.5H21M15.5 10.5H21M18 6.5v4" />
    </svg>
  )
}
