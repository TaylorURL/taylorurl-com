import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useConsole } from '@hooks/console/useConsole'
import { BigFigure } from '../../../../components/console/BigFigure'
import { Panel } from '../../../../components/console/Panel'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'

// As many as stand in the block beside the headline without scrolling.
const SHOWN = 3

const PLACES = {
  inbox: 'The Inbox',
  payments: 'Stripe',
  status: 'The uptime monitor',
  server: 'The server',
}

function Action({ item }) {
  return item.href ? (
    <a className="console-dark" href={item.href}>
      {item.action}
    </a>
  ) : (
    <Link className="console-dark" to={item.to}>
      {item.action}
    </Link>
  )
}

/** What is waiting on the studio, gathered from the sections it comes from. */
export function NeedsBlock() {
  const { needs } = useConsole()
  const { items, missing, loading } = needs
  const [every, setEvery] = useState(false)
  const quiet = missing.length
    ? `${missing.map(name => PLACES[name]).join(' and ')} did not answer, so this may be short.`
    : null

  if (loading && !items.length) {
    return (
      <Panel color="yellow" span={4} title="What needs you" busy>
        <SkeletonRows rows={3} />
      </Panel>
    )
  }

  return (
    <Panel color="yellow" span={4}>
      <header className="console-needs-head">
        <BigFigure value={items.length} />
        <h2>
          {items.length === 1 ? 'thing' : 'things'}
          <br />
          {items.length === 1 ? 'needs' : 'need'} you
        </h2>
      </header>
      {items.length ? (
        <ul className="console-needs">
          {(every ? items : items.slice(0, SHOWN)).map(item => (
            <li key={item.key}>
              <div className="min-w-0">
                <b title={item.title}>{item.title}</b>
                <small title={item.detail}>{item.detail}</small>
              </div>
              <Action item={item} />
            </li>
          ))}
        </ul>
      ) : (
        !missing.length && (
          <p className="text-[19px] font-semibold leading-snug">
            Every message is answered, every site is up and every client is paid up.
          </p>
        )
      )}
      {items.length > SHOWN && (
        <div className="console-actions">
          <button
            type="button"
            className="console-quiet"
            aria-expanded={every}
            onClick={() => setEvery(on => !on)}
          >
            {every ? 'Show Fewer' : `Show ${items.length - SHOWN} More`}
          </button>
        </div>
      )}
      {quiet && <p className="console-card-foot">{quiet}</p>}
    </Panel>
  )
}
