import { faultMessage } from '@utils/errors/FaultUtility'

const NOT_READ = 'That did not load. Try again in a moment.'

// Raw error text from feeds is replaced with plain wording; a section's own sentences and
// node arrays pass through unchanged.
export function readable(children) {
  return typeof children === 'string' ? faultMessage(children, NOT_READ) : children
}
