import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkFunnel(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3 4.5h18l-7 8v8l-4-2.5v-5.5z" />
      <path d="M7.5 8.5h9" />
    </svg>
  )
}
