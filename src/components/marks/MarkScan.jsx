import { LINE_MARK_SVG } from '@constants/marks/MarkConstants'

export function MarkScan(props) {
  return (
    <svg {...LINE_MARK_SVG} {...props}>
      <path d="M3.5 3.5h6v6h-6zM14.5 3.5h6v6h-6zM3.5 14.5h6v6h-6z" />
      <path d="M5.5 5.5h2v2h-2zM16.5 5.5h2v2h-2zM5.5 16.5h2v2h-2z" />
      <path d="M14.5 14.5h2.5v2.5h-2.5zM18.5 18.5h2v2h-2zM14.5 20.5h2M20.5 14.5v2" />
    </svg>
  )
}
