import { Opening } from '@components/site/Opening'
import { ExampleFrame } from './ExampleFrame'

const MONTH = [
  { day: 4, ask: 'Oil changes went up. Here’s the new list.', reply: 'It’s up.' },
  { day: 11, ask: 'Can you use this picture of the crew?', reply: 'It’s on the front.' },
  {
    day: 17,
    reply: 'A form stopped working on one phone last night. I saw it, and it’s fixed.',
  },
  { day: 22, ask: 'We do trailers now. Can that have a page?', reply: 'It has one.' },
  { day: 27, ask: 'We’re closed the 31st.', reply: 'It’s across the top.' },
]

/** A month of a site under care: what was asked for, and what came back. */
export default function MonthExample({ title, lead, actions }) {
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <ExampleFrame caption="An example month, backed up every day">
        <ol className="tu-ex-month">
          {MONTH.map(({ day, ask, reply }) => (
            <li key={day}>
              <span>Day {day}</span>
              <span>{ask ? <>You text: {ask}</> : 'You didn’t have to ask.'}</span>
              <b>{reply}</b>
            </li>
          ))}
        </ol>
      </ExampleFrame>
    </Opening>
  )
}
