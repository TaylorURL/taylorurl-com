import { PROSE } from '../../constants/kit/KitStyleConstants'

/** Body copy for reading. */
export function Prose({ className = '', children }) {
  return <div className={`${PROSE} ${className}`.trim()}>{children}</div>
}
