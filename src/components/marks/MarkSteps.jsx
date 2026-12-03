import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkSteps(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 20.5h4.5V16H12v-4.5h4.5V7H21" />
      <path d="M3 20.5V16" />
    </svg>
  )
}
