import { readable } from '@utils/console/ReadableUtility'

/** The shared look for a section's failed-read message. */
export function ConsoleError({ children }) {
  if (!children) return null
  return (
    <p className="console-fault" role="status">
      {readable(children)}
    </p>
  )
}
