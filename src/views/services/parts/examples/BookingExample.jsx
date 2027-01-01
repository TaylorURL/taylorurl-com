import { useState } from 'react'
import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'
import { ToolPaypal } from '@components/marks/ToolPaypal'
import { ToolSquare } from '@components/marks/ToolSquare'
import { ToolStripe } from '@components/marks/ToolStripe'

const HOURS = ['8:00', '9:00', '10:00', '11:00', '1:00', '2:00', '3:00']
const TAKEN = { '8:00': 'Brakes', '11:00': 'Alignment', '2:00': 'Oil and filter' }
const PAY = [
  { name: 'Stripe', Mark: ToolStripe },
  { name: 'Square', Mark: ToolSquare },
  { name: 'PayPal', Mark: ToolPaypal },
]

/** A customer picks a time on the left, and it is on the day's sheet on the right. */
export default function BookingExample({ title, lead, actions }) {
  const [time, setTime] = useState('10:00')
  const [pay, setPay] = useState('Stripe')
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example. Your customer picks on one side, and it lands on the other.">
        <div className="tu-ex-cols">
          <div className="tu-ex-book">
            <h2 className="tu-h3" id="book-time">
              Tires, Thursday. What time?
            </h2>
            <div className="tu-ex-times" role="group" aria-labelledby="book-time">
              {HOURS.map(hour => (
                <button
                  key={hour}
                  type="button"
                  disabled={hour in TAKEN}
                  aria-pressed={hour === time}
                  onClick={() => setTime(hour)}
                >
                  {hour}
                </button>
              ))}
            </div>
            <h2 className="tu-h3" id="book-pay">
              Pay with
            </h2>
            <div className="tu-ex-times is-pay" role="group" aria-labelledby="book-pay">
              {PAY.map(({ name, Mark }) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === pay}
                  onClick={() => setPay(name)}
                >
                  <Mark aria-hidden="true" />
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div className="tu-ex-day" aria-live="polite">
            <h2 className="tu-h3">Your Thursday</h2>
            <ol>
              {HOURS.map(hour => (
                <li key={hour} className={hour === time ? 'is-new' : undefined}>
                  <b>{hour}</b>
                  {hour === time ? (
                    <span>
                      Tires <small>Paid, into your {pay} account</small>
                    </span>
                  ) : (
                    <span className={hour in TAKEN ? 'is-in' : undefined}>
                      {TAKEN[hour] ?? 'Open'}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </ExampleFrame>
    </Opening>
  )
}
