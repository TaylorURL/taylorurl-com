import { BRAND_MARK_SVG } from '@constants/marks/MarkConstants'

// The torch alone: the full BBB seal is unreadable at menu-row size.
export function MarkBBB(props) {
  return (
    <svg {...BRAND_MARK_SVG} data-mark="bbb" {...props}>
      <path d="M12 1.8c2.7 3 4.4 5.3 4.4 7.7a4.4 4.4 0 0 1-8.8 0c0-1.1.4-2 1.1-3 .2 1 .8 1.7 1.7 1.9-.6-2.4.3-4.6 1.6-6.6zM8 14.6h8l-1.1 2.4H9.1L8 14.6zm2.3 3.3h3.4l.7 4.3H9.6l.7-4.3z" />
    </svg>
  )
}
