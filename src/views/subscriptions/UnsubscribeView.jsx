import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { unsubscribeToken } from '@services/leads/SubscriptionService'
import { faultMessage } from '@utils/errors/FaultUtility'
import SubscriptionShell from './parts/SubscriptionShell'
import UnsubscribeForm from './parts/UnsubscribeForm'

// Leads with the fact the reader came for: the address is still on the list.
const NOT_TAKEN_OFF = 'That address could not be taken off the list just now.'

const COPY = {
  working: {
    heading: 'Taking this address off the list.',
  },
  done: {
    heading: 'You’re off the list.',
    body: 'Nothing more goes to this address.',
  },
  already: {
    heading: 'You’re already off the list.',
    body: 'This address came off the list earlier.',
  },
  missing: {
    heading: 'Take your address off the list.',
    body: 'Enter the address the email arrived at. It comes off every list I send from.',
  },
  invalid: {
    heading: 'This link doesn’t match an address.',
    body: 'Open the unsubscribe link from the email again, or reply to that email and I will take the address off.',
  },
  failed: {
    heading: 'This link didn’t work.',
    body: 'Reply to that email and I will take the address off.',
  },
}

// Checks COPY's own keys only: a plain COPY[settled] answers truthy for state=constructor and leaves an empty page.
const known = settled => Object.prototype.hasOwnProperty.call(COPY, settled)

/**
 * Unsubscribe page. A `token` link is sent on arrival; lead and outreach links were already handled by their
 * own endpoints and arrive with `state`. Old newsletter mail still carries `token` links, so that branch stays.
 * No button on either link: a mail client that prefetches it still ends with the address off the list.
 */
export default function UnsubscribeView() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const settled = params.get('state')
  // A static render never sees the query string, so the real state is set on mount.
  const [state, setState] = useState('working')
  const [failure, setFailure] = useState('')
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) return
    sent.current = true
    if (settled) {
      setState(known(settled) ? settled : 'failed')
      return
    }
    if (!token) {
      setState('missing')
      return
    }

    unsubscribeToken(token)
      .then(({ already }) => setState(already ? 'already' : 'done'))
      .catch(cause => {
        setFailure(faultMessage(cause, NOT_TAKEN_OFF))
        setState('failed')
      })
  }, [settled, token])

  const copy = COPY[state]

  // The reason is added before the way off, never in its place, so the reader is never left with no way off the list.
  const body = state === 'failed' && failure ? `${failure} ${copy.body}` : copy.body

  return (
    <>
      <SEO
        title="Unsubscribe"
        description="Take an address off the TaylorURL mailing list."
        path="/unsubscribe"
        noIndex
      />
      <SubscriptionShell heading={copy.heading} body={body}>
        {state === 'missing' && <UnsubscribeForm onDone={() => setState('done')} />}
      </SubscriptionShell>
    </>
  )
}
