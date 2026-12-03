import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { BUTTONS } from '../../constants/kit/KitStyleConstants'

/** A route on this site or an outside address, drawn as one of the two pills. */
export function Button({
  to,
  href,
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
  if (to) {
    return (
      <Link to={to} className={style} {...rest}>
        {inner}
      </Link>
    )
  }
  return (
    <a href={href} className={style} {...rest}>
      {inner}
    </a>
  )
}
