import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkCanvass(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="3" y="8.5" width="6" height="7" />
      <path d="M9 12h3.5" />
      <path d="M12.5 5v14" />
      <path d="M12.5 5h8M12.5 12h8M12.5 19h8" />
    </svg>
  )
}
