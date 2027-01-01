import { useState } from 'react'
import { Check } from 'lucide-react'
import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

const PUNCHED = 7

const SCREENS = [
  {
    note: 'You’re booked for Tuesday at 9:00.',
    head: 'Book a chair',
    act: 'Book Tuesday, 9:00',
    times: ['9:00', '9:45', '10:30', '11:15', '1:00', '1:45'],
  },
  {
    note: 'That’s seven. Three to go.',
    head: 'Three more and the next one’s free',
    act: 'Show at the Counter',
    punches: Array.from({ length: 10 }, (_, index) => index < PUNCHED),
  },
  {
    note: 'Next stop is ready. Tap for the sheet.',
    head: 'Water heater, 2nd stop',
    act: 'Take the Photo',
    rows: [
      { text: 'Shut off the gas', done: true },
      { text: 'Photo of the old unit', done: true },
      { text: 'Photo of the new one' },
      { text: 'Customer signs' },
    ],
  },
  {
    note: 'Your invoice is ready.',
    head: 'Your account',
    act: 'Pay the Invoice',
    rows: [
      { text: 'Invoice, ready to pay' },
      { text: 'Next visit, Tuesday at 9:00' },
      { text: 'Last visit, with photos' },
      { text: 'Warranty' },
    ],
  },
]

function Screen({ times, punches, rows }) {
  if (times) {
    return (
      <ul className="tu-ex-app-times">
        {times.map((time, index) => (
          <li key={time} className={index === 0 ? 'is-on' : undefined}>
            {time}
          </li>
        ))}
      </ul>
    )
  }
  if (punches) {
    return (
      <ul className="tu-ex-app-punches">
        {punches.map((done, index) => (
          <li key={index} className={done ? 'is-on' : undefined}>
            {done ? <Check strokeWidth={2.4} aria-hidden="true" /> : index + 1}
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="tu-ex-app-rows">
      {rows.map(({ text, done }) => (
        <li key={text} className={done ? 'is-done' : undefined}>
          {text}
          {done && <Check strokeWidth={2.4} aria-hidden="true" />}
        </li>
      ))}
    </ul>
  )
}

/** What a local business puts in an app: pick one and the phone shows it. */
export default function AppExample({ title, lead, actions, uses }) {
  const [at, setAt] = useState(0)
  const { note, head, act, ...screen } = SCREENS[at]
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example app. Pick what it’s for." className="tu-ex-app">
        <div className="tu-ex-cols">
          <div
            className="tu-ex-options"
            role="group"
            aria-label="What a local business puts in an app"
          >
            {uses.map((use, index) => (
              <button
                key={use.title}
                type="button"
                aria-pressed={index === at}
                onClick={() => setAt(index)}
              >
                <b>{use.title}</b>
                <span>{use.body}</span>
              </button>
            ))}
          </div>
          <div className="tu-ex-phone-ground">
            <div className="tu-ex-phone" aria-live="polite">
              <p className="tu-ex-phone-note">
                <b>Your Business</b>
                {note}
              </p>
              <p className="tu-ex-phone-head">{head}</p>
              <Screen {...screen} />
              <p className="tu-ex-phone-act">{act}</p>
            </div>
          </div>
        </div>
      </ExampleFrame>
    </Opening>
  )
}
