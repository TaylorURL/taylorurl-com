import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

/** A link onward to a page, with an arrow. */
export function MoreLink({ to, children }) {
  return (
    <Link to={to} className="tu-more">
      {children}
      <ArrowRight strokeWidth={2} aria-hidden="true" />
    </Link>
  )
}
