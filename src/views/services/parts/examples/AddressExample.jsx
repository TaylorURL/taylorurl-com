import { useState } from 'react'
import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

const PEOPLE = [
  { box: 'sales', about: 'Here’s the estimate you asked for', lands: 'the front desk' },
  { box: 'service', about: 'We’re on for Thursday', lands: 'whoever is on call' },
  { box: 'billing', about: 'Receipt attached', lands: 'the office' },
]

/** The visitor's own name turned into addresses, and how they read in a customer's inbox. */
export default function AddressExample({ title, lead, actions }) {
  const [typed, setTyped] = useState('')
  const name = typed.trim() || 'Your Business'
  const domain = `${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'yourbusiness'}.com`
  const free = domain.slice(0, -4)
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example of what your customer sees" className="tu-ex-mail">
        <div className="tu-ex-field">
          <label htmlFor="mail-name">What’s the business called?</label>
          <input
            id="mail-name"
            type="text"
            value={typed}
            maxLength={22}
            autoComplete="off"
            placeholder="Your Business"
            onChange={event => setTyped(event.target.value)}
          />
          <p style={{ '--long': domain.length + 4 }}>you@{domain}</p>
        </div>
        <ul>
          {PEOPLE.map(({ box, about, lands }) => (
            <li key={box}>
              <b>{name}</b>
              <span>
                {box}@{domain}
              </span>
              <span>{about}</span>
              <small>Replies go to {lands}</small>
            </li>
          ))}
          <li className="is-old">
            <b>{free}</b>
            <span>{free}@gmail.com</span>
            <span>Estimate</span>
            <small>The free account it replaces</small>
          </li>
        </ul>
      </ExampleFrame>
    </Opening>
  )
}
