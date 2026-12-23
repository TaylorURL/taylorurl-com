import { useState } from 'react'
import { Opening } from '@components/site/Opening'

const TODAY = [
  { job: 'Brake pads, front', who: 'Bay 1', state: 'In the bay' },
  { job: 'Alternator', who: 'Bay 2', state: 'Waiting on parts' },
  { job: 'Oil and filter', who: 'Lot', state: 'Ready to go out' },
]
const NEXT = ['Flat repair', 'State inspection', 'Wiper motor', 'Battery']

/** A front desk program that keeps taking jobs with the internet unplugged. */
export default function CounterExample({ title, lead, actions }) {
  const [online, setOnline] = useState(true)
  const [added, setAdded] = useState([{ job: NEXT[0], sent: true }])
  const waiting = added.filter(entry => !entry.sent).length
  const full = added.length === NEXT.length

  const plug = () => {
    if (!online) setAdded(added.map(entry => ({ ...entry, sent: true })))
    setOnline(!online)
  }
  const add = () => setAdded([...added, { job: NEXT[added.length], sent: online }])

  return (
    <Opening ground="pale" title={title} lead={lead} actions={actions}>
      <div className="tu-sv-window">
        <p className="tu-sv-window-top">
          <b>Your Repair Shop</b> Front desk, an example
        </p>
        <p className={online ? 'tu-sv-net' : 'tu-sv-net is-off'} aria-live="polite">
          {online
            ? 'Online. The website has the same list.'
            : `No internet. Still working, with ${waiting} saved here to send.`}
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">Job</th>
              <th scope="col">Where</th>
              <th scope="col">Now</th>
            </tr>
          </thead>
          <tbody>
            {TODAY.map(row => (
              <tr key={row.job}>
                <td>{row.job}</td>
                <td>{row.who}</td>
                <td>{row.state}</td>
              </tr>
            ))}
            {added.map(entry => (
              <tr key={entry.job} className={entry.sent ? undefined : 'is-mark'}>
                <td>{entry.job}</td>
                <td>Counter</td>
                <td>{entry.sent ? 'Checked in' : 'Saved on this computer'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="tu-sv-window-acts">
          <button type="button" onClick={plug}>
            {online ? 'Unplug the internet' : 'Plug it back in'}
          </button>
          <button type="button" onClick={full ? () => setAdded(added.slice(0, 1)) : add}>
            {full ? 'Clear the counter' : 'Check in a job'}
          </button>
        </div>
      </div>
    </Opening>
  )
}
