import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkTarget(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" />
      <path d="M10.5 10.5h3v3h-3z" />
    </svg>
  )
}
