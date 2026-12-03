import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkQuery(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M7.5 4.5H3.5v15h4" />
      <path d="M16.5 4.5h4v15h-4" />
      <path d="M9.5 9.5a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4.5" />
      <path d="M12 16.5v1.5" />
    </svg>
  )
}
