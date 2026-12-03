import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkRack(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <rect x="3" y="4.5" width="18" height="6" />
      <rect x="3" y="13.5" width="18" height="6" />
      <path d="M6.5 7.5h1M6.5 16.5h1" />
      <path d="M13 7.5h5M13 16.5h5" />
    </svg>
  )
}
