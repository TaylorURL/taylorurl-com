import { useState } from 'react'
import { Opening } from '@components/site/Opening'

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
  return (
    <Opening title={title} lead={lead} actions={actions} className="tu-sv-mail">
      <div className="tu-sv-mail-name">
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
      </div>
      <p className="tu-sv-mail-big" style={{ '--long': domain.length + 4 }}>
        you@<mark>{domain}</mark>
      </p>
      <div className="tu-sv-mail-box">
        <p className="tu-sv-mail-top">An example of what your customer sees</p>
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
            <b>{typed.trim() ? `${domain.slice(0, -4)}` : 'yourbusiness'}</b>
            <span>{domain.slice(0, -4)}@gmail.com</span>
            <span>Estimate</span>
            <small>The free account it replaces</small>
          </li>
        </ul>
      </div>
    </Opening>
  )
}
