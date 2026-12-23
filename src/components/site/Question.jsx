import { Message } from './Message'

/** The visitor's question, set as a slab, that the section under it answers. */
export function Question({ as = 'h2', children }) {
  return (
    <Message as={as} className="tu-question">
      {children}
    </Message>
  )
}
