import { useState } from 'react'
import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

// One for each of the page's `uses`, in their order.
const FILLED = [
  name => (
    <>
      Text at 8:00 the morning of: “Hi <b>{name}</b>, see you at 9 today.”
    </>
  ),
  name => (
    <>
      Friday’s numbers. New this week: <b>{name}</b>. Still to invoice: <b>{name}</b>.
    </>
  ),
  name => (
    <>
      Accounts. <b>{name}</b>, added today.
    </>
  ),
  name => (
    <>
      Invoice to <b>{name}</b>, sent when the job closes.
    </>
  ),
]

/** One name typed once, and the four places it would have been typed again. */
export default function EntryExample({ title, lead, actions, uses }) {
  const [typed, setTyped] = useState('')
  const name = typed.trim() || 'Your customer'
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example of the four places the name goes">
        <div className="tu-ex-field">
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
        <ul className="tu-ex-entry">
          {uses.map((use, index) => (
            <li key={use.title}>
              <div>
                <h2 className="tu-h3">{use.title}</h2>
                <p>{use.body}</p>
              </div>
              <p>{FILLED[index](name)}</p>
            </li>
          ))}
        </ul>
      </ExampleFrame>
    </Opening>
  )
}
