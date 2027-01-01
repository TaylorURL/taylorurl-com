import { useState } from 'react'
import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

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
  const views = [
    { label: 'As It Came In', on: !sorted, to: false },
    { label: 'Sorted', on: sorted, to: true },
  ]
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example inbox" className="tu-ex-inbox">
        <div className="tu-ex-tabs" role="group" aria-label="Show the inbox">
          {views.map(({ label, on, to }) => (
            <button key={label} type="button" aria-pressed={on} onClick={() => setSorted(to)}>
              {label}
            </button>
          ))}
        </div>
        {sorted ? (
          PILES.map(pile => (
            <div key={pile.key} className="tu-ex-pile">
              <p className={pile.key === 'you' ? 'tu-ex-mark' : undefined}>{pile.name}</p>
              <ul>
                {MAIL.filter(mail => mail.to === pile.key).map(mail => (
                  <Row key={mail.about} mail={mail} done />
                ))}
              </ul>
            </div>
          ))
        ) : (
          <ul className="tu-ex-pile">
            {MAIL.map(mail => (
              <Row key={mail.about} mail={mail} />
            ))}
          </ul>
        )}
      </ExampleFrame>
    </Opening>
  )
}
