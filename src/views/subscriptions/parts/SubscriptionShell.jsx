import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { Message } from '@components/site/Message'

/**
 * Where the unsubscribe page reports what happened, as an answer.
 *
 * @param {object} props
 * @param {string} props.heading
 * @param {string} [props.body] - one line of detail, omitted while working
 * @param {import('react').ReactNode} [props.children] - what the reader still
 *   has to do, set between the detail and the two ways onward
 */
export default function SubscriptionShell({ heading, body, children }) {
  return (
    <Band ground="pale" className="tu-list">
      <Message as="h1" from="me">
        {heading}
      </Message>
      {body && <p>{body}</p>}
      {children}
      <div className="tu-acts">
        <ActionLink to="/" kind={children ? 'text' : 'fill'}>
          Return to Home
        </ActionLink>
        <ActionLink to="/contact" kind="text">
          Get in Touch
        </ActionLink>
      </div>
    </Band>
  )
}
