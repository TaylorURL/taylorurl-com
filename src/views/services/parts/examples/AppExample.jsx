import { useState } from 'react'
import { Band } from '@components/site/Band'

function Times() {
  return (
    <>
      <p className="tu-sv-app-head">Book a chair</p>
      <ul className="tu-sv-app-times">
        {['9:00', '9:45', '10:30', '11:15', '1:00', '1:45'].map(time => (
          <li key={time} className={time === '9:00' ? 'is-mark' : undefined}>
            {time}
          </li>
        ))}
      </ul>
      <p className="tu-sv-app-do">Book Tuesday, 9:00</p>
    </>
  )
}

function Punches() {
  return (
    <>
      <p className="tu-sv-app-head">Three more and the next one’s free</p>
      <ul className="tu-sv-app-punches">
        {Array.from({ length: 10 }, (_, index) => (
          <li key={index} className={index < 6 ? 'is-in' : index === 6 ? 'is-mark' : undefined} />
        ))}
      </ul>
      <p className="tu-sv-app-do">Show at the counter</p>
    </>
  )
}

function JobSheet() {
  return (
    <>
      <p className="tu-sv-app-head">Water heater, 2nd stop</p>
      <ul className="tu-sv-app-list">
        <li className="is-in">Shut off the gas</li>
        <li className="is-in">Photo of the old unit</li>
        <li className="is-mark">Photo of the new one</li>
        <li>Customer signs</li>
      </ul>
      <p className="tu-sv-app-do">Take the photo</p>
    </>
  )
}

function Papers() {
  return (
    <>
      <p className="tu-sv-app-head">Your account</p>
      <ul className="tu-sv-app-list is-plain">
        <li className="is-mark">Invoice, ready to pay</li>
        <li>Next visit, Tuesday at 9:00</li>
        <li>Last visit, with photos</li>
        <li>Warranty</li>
      </ul>
      <p className="tu-sv-app-do">Pay the invoice</p>
    </>
  )
}

const SCREENS = [Times, Punches, JobSheet, Papers]
const NOTES = [
  'You’re booked for Tuesday at 9:00.',
  'That’s seven. Three to go.',
  'Next stop is ready. Tap for the sheet.',
  'Your invoice is ready.',
]

/** What a local business puts in an app: pick one and the phone shows it. */
export default function AppExample({ title, lead, actions, uses }) {
  const [at, setAt] = useState(0)
  const Screen = SCREENS[at]
  return (
    <Band ground="blue" className="tu-opening is-long tu-sv-app">
      <div className="tu-sv-app-words">
        <h1>{title}</h1>
        <p className="tu-opening-lead">{lead}</p>
        <div className="tu-acts">{actions}</div>
      </div>
      <div className="tu-sv-app-uses">
        <h2>What a local business puts in an app</h2>
        {uses.map((use, index) => (
          <button
            key={use.title}
            type="button"
            className={index === at ? 'is-on' : undefined}
            aria-pressed={index === at}
            onClick={() => setAt(index)}
          >
            <b>{use.title}</b>
            <span>{use.body}</span>
          </button>
        ))}
      </div>
      <div className="tu-sv-phone">
        <p className="tu-sv-phone-note">
          <b>Your Business</b> {NOTES[at]}
        </p>
        <div className="tu-sv-phone-app">
          <p className="tu-sv-phone-top">Your Business</p>
          <Screen />
        </div>
        <p className="tu-sv-tag">An example app</p>
      </div>
    </Band>
  )
}
