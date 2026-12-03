import { MONO_LABEL } from '../../constants/console/ConsoleTokenConstants'
import { readable } from '@utils/console/ReadableUtility'

/** The shared look for a section's failed-read message. */
export function ConsoleError({ children, area }) {
  if (!children) return null
  return (
    <p
      className={`${MONO_LABEL} console-card px-5 py-3 text-[color:var(--warn)]`}
      role="status"
      style={area ? { '--area': area } : undefined}
    >
      {readable(children)}
    </p>
  )
}
