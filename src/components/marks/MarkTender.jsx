import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkTender(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <ellipse cx="12" cy="6" rx="8" ry="2.5" />
      <path d="M4 6v6c0 1.38 3.58 2.5 8 2.5s8-1.12 8-2.5V6" />
      <path d="M4 12v6c0 1.38 3.58 2.5 8 2.5s8-1.12 8-2.5v-6" />
    </svg>
  )
}
