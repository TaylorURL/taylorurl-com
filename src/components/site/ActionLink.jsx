import { Link } from 'react-router-dom'

/**
 * A link that asks for something. `to` is a page here, `href` anywhere else.
 *
 * @param {object} props
 * @param {'fill' | 'line' | 'text'} [props.kind] One `fill` to a section.
 */
export function ActionLink({ to, href, kind = 'fill', className = '', children, ...rest }) {
  const look = `tu-act is-${kind} ${className}`.trim()
  if (to) {
    return (
      <Link to={to} className={look} {...rest}>
        {children}
      </Link>
    )
  }
  return (
    <a href={href} className={look} {...rest}>
      {children}
    </a>
  )
}
