import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { BUTTONS } from '../../constants/kit/KitStyleConstants'

/** A route on this site, drawn as one of the two pills. */
export function Button({
  to,
  variant = 'primary',
  arrow = false,
  className = '',
  children,
  ...rest
}) {
  const style = `${BUTTONS[variant]} ${className}`.trim()
  const inner = (
    <>
      <span className="wa-btn-label">{children}</span>
      {arrow && <ChevronRight className="wa-btn-icon h-4 w-4" strokeWidth={2} aria-hidden="true" />}
    </>
  )
  return (
    <Link to={to} className={style} {...rest}>
      {inner}
    </Link>
  )
}
