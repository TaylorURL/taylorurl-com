import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkPage(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M4 3.5h10l5.5 5.5v11.5H4z" />
      <path d="M14 3.5v5.5h5.5" />
      <path d="M7 12.5h9.5M7 15.5h9.5M7 18.5h6" />
    </svg>
  )
}
