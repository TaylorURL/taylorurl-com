import { useState } from 'react'
import { Band } from '@components/site/Band'

const MAIL = [
  {
    from: 'Parts supplier',
    about: 'Invoice attached',
    to: 'filed',
    did: 'Read the invoice, filed it',
  },
  {
    from: 'A customer',
    about: 'Are you open Saturday?',
    to: 'draft',
    did: 'Drafted “Yes, 8 to noon.”',
  },
  { from: 'A customer', about: 'The leak is back', to: 'you', did: 'Put it at the top for you' },
  { from: 'A newsletter', about: 'Ten tips for spring', to: 'filed', did: 'Filed it, no reply' },
  {
    from: 'New enquiry',
    about: 'How much for a water heater?',
    to: 'draft',
    did: 'Drafted three questions back',
  },
  {
    from: 'Your landlord',
    about: 'Lease renewal, please sign',
    to: 'you',
    did: 'Put it at the top for you',
  },
]
const PILES = [
  { key: 'you', name: 'Needs you' },
  { key: 'draft', name: 'Reply drafted, ready to send' },
  { key: 'filed', name: 'Filed' },
]

function Row({ mail, done }) {
  return (
    <li>
      <b>{mail.from}</b>
      <span>{mail.about}</span>
      {done && <small>{mail.did}</small>}
    </li>
  )
}

/** The same six emails as they arrived and after they are sorted. */
export default function InboxExample({ title, lead, actions }) {
  const [sorted, setSorted] = useState(true)
  return (
    <Band ground="navy" className="tu-opening is-long tu-sv-ai">
      <div className="tu-sv-ai-words">
        <h1>{title}</h1>
        <p className="tu-opening-lead">{lead}</p>
        <div className="tu-acts">{actions}</div>
      </div>
      <div className="tu-sv-inbox">
        <div className="tu-sv-inbox-top">
          <p>An example inbox</p>
          <div role="group" aria-label="Show the inbox">
            <button
              type="button"
              className={sorted ? undefined : 'is-on'}
              aria-pressed={!sorted}
              onClick={() => setSorted(false)}
            >
              As it came in
            </button>
            <button
              type="button"
              className={sorted ? 'is-on' : undefined}
              aria-pressed={sorted}
              onClick={() => setSorted(true)}
            >
              Sorted
            </button>
          </div>
        </div>
        {sorted ? (
          PILES.map(pile => (
            <div key={pile.key} className={`tu-sv-pile is-${pile.key}`}>
              <p>{pile.name}</p>
              <ul>
                {MAIL.filter(mail => mail.to === pile.key).map(mail => (
                  <Row key={mail.about} mail={mail} done />
                ))}
              </ul>
            </div>
          ))
        ) : (
          <div className="tu-sv-pile">
            <ul>
              {MAIL.map(mail => (
                <Row key={mail.about} mail={mail} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </Band>
  )
}
