import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkFind(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 5.5h7M3 10h7M3 14.5h4" />
      <circle cx="15.5" cy="13.5" r="4.5" />
      <path d="M18.5 16.5L20.5 18.5" />
    </svg>
  )
}
