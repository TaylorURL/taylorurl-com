import { useState } from 'react'
import { Opening } from '@components/site/Opening'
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
    <Opening ground="pale" title={title} lead={lead} actions={actions}>
      <div className="tu-sv-book-stage">
        <div className="tu-sv-book-site">
          <p className="tu-sv-tag">An example: what your customer presses</p>
          <p className="tu-sv-book-ask" id="book-time">
            Tires, Thursday. What time?
          </p>
          <div className="tu-sv-book-times" role="group" aria-labelledby="book-time">
            {HOURS.map(hour => (
              <button
                key={hour}
                type="button"
                disabled={hour in TAKEN}
                className={hour === time ? 'is-on' : undefined}
                aria-pressed={hour === time}
                onClick={() => setTime(hour)}
              >
                {hour}
              </button>
            ))}
          </div>
          <p className="tu-sv-book-ask" id="book-pay">
            Pay with
          </p>
          <div className="tu-sv-book-pays" role="group" aria-labelledby="book-pay">
            {PAY.map(({ name, Mark }) => (
              <button
                key={name}
                type="button"
                className={name === pay ? 'is-on' : undefined}
                aria-pressed={name === pay}
                onClick={() => setPay(name)}
              >
                <Mark aria-hidden="true" />
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="tu-sv-book-day" aria-live="polite">
          <p>Your Thursday</p>
          <ol>
            {HOURS.map(hour => (
              <li
                key={hour}
                className={hour === time ? 'is-mark' : hour in TAKEN ? 'is-in' : undefined}
              >
                <b>{hour}</b>
                {hour === time ? (
                  <span>
                    Tires <small>Paid, into your {pay} account</small>
                  </span>
                ) : (
                  <span>{TAKEN[hour] ?? 'Open'}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Opening>
  )
}
