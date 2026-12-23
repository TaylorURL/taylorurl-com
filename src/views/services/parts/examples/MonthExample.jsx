import { useState } from 'react'
import { Message } from '@components/site/Message'
import { Opening } from '@components/site/Opening'

const EVENTS = {
  4: { name: 'New prices', ask: 'Oil changes went up. Here’s the new list.', reply: 'It’s up.' },
  11: {
    name: 'New photo',
    ask: 'Can you use this picture of the crew?',
    reply: 'It’s on the front.',
  },
  17: {
    name: 'A fault',
    reply: 'A form stopped working on one phone last night. I saw it, and it’s fixed.',
  },
  22: { name: 'New page', ask: 'We do trailers now. Can that have a page?', reply: 'It has one.' },
  27: { name: 'Holiday hours', ask: 'We’re closed the 31st.', reply: 'It’s across the top.' },
}
const DAYS = Array.from({ length: 30 }, (_, index) => index + 1)

/** A month of a site under care: a backup every day, and the days something was asked for. */
export default function MonthExample({ title, lead, actions }) {
  const [day, setDay] = useState(4)
  const { ask, reply } = EVENTS[day]
  return (
    <Opening title={title} lead={lead} actions={actions} className="tu-sv-care">
      <div className="tu-sv-month">
        <div className="tu-sv-month-talk" aria-live="polite">
          <p>An example month, backed up every day. Press a yellow day.</p>
          {ask && <Message>{ask}</Message>}
          <Message from="me">{reply}</Message>
        </div>
        <ol>
          {DAYS.map(number => (
            <li key={number}>
              {EVENTS[number] ? (
                <button
                  type="button"
                  className={number === day ? 'is-on' : undefined}
                  aria-pressed={number === day}
                  onClick={() => setDay(number)}
                >
                  <b>{number}</b>
                  <span>{EVENTS[number].name}</span>
                </button>
              ) : (
                <p>
                  <b>{number}</b>
                  <span>Backed up</span>
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </Opening>
  )
}
