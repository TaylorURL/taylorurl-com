import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkTalk(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 3h11v6.5H6.5l-3.5 3z" />
      <path d="M10 11h11v6.5h-7.5l-3.5 3z" />
    </svg>
  )
}
