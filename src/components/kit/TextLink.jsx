import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

/** A text link with a 2px brand underline and a chevron that moves right on hover. */
export function TextLink({ to, href, label, className = '' }) {
  const style = `wa-textlink group ${className}`.trim()
  const inner = (
    <>
      <span className="wa-textlink-label">{label}</span>
      <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
    </>
  )
  if (to) {
    return (
      <Link to={to} className={style}>
        {inner}
      </Link>
    )
  }
  return (
    <a href={href} className={style} target="_blank" rel="noreferrer">
      {inner}
    </a>
  )
}
