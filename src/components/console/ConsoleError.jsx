import { TriangleAlert } from 'lucide-react'
import { readable } from '@utils/console/ReadableUtility'

/** The shared look for a section's failed-read message. */
export function ConsoleError({ children }) {
  if (!children) return null
  return (
    <p className="console-fault" role="status">
      <TriangleAlert strokeWidth={2.2} aria-hidden="true" />
      <span>{readable(children)}</span>
    </p>
  )
}
