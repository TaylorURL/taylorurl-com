import { useState } from 'react'
import { Band } from '@components/site/Band'
import { Message } from '@components/site/Message'

/** One name typed once, and the four places it would have been typed again. */
export default function EntryExample({ title, lead, actions, uses }) {
  const [typed, setTyped] = useState('')
  const name = typed.trim() || 'Your customer'
  const filled = [
    <div className="tu-sv-out is-text">
      <small>Text, 8:00 the morning of</small>
      <Message from="me">
        Hi <mark>{name}</mark>, see you at 9 today.
      </Message>
    </div>,
    <div className="tu-sv-out is-report">
      <b>Friday’s numbers</b>
      <span>
        New this week <mark>{name}</mark>
      </span>
      <span>
        Still to invoice <mark>{name}</mark>
      </span>
    </div>,
    <div className="tu-sv-out is-accounts">
      <b>Accounts</b>
      <span>
        <mark>{name}</mark> Added today
      </span>
      <span>
        <i>Last customer</i> Added Tuesday
      </span>
    </div>,
    <div className="tu-sv-out is-invoice">
      <b>Invoice</b>
      <span>
        To <mark>{name}</mark>
      </span>
      <small>Sent when the job closes</small>
    </div>,
  ]
  return (
    <Band className="tu-opening is-long">
      <div className="tu-sv-entry-words">
        <h1>{title}</h1>
        <p className="tu-opening-lead">{lead}</p>
        <div className="tu-acts">{actions}</div>
      </div>
      <div className="tu-sv-entry-once">
        <label htmlFor="entry-name">Type a customer’s name once</label>
        <input
          id="entry-name"
          type="text"
          value={typed}
          maxLength={24}
          autoComplete="off"
          placeholder="Your customer"
          onChange={event => setTyped(event.target.value)}
        />
      </div>
      <p className="tu-sv-tag tu-sv-entry-tag">An example of the four places the name goes.</p>
      <ul className="tu-sv-entry-out">
        {uses.map((use, index) => (
          <li key={use.title}>
            {filled[index]}
            <h2>{use.title}</h2>
            <p>{use.body}</p>
          </li>
        ))}
      </ul>
    </Band>
  )
}
