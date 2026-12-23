import { useState } from 'react'
import { Opening } from '@components/site/Opening'
import RepairPages from './RepairPages'

/** One page before and after, under an address that stays the same. */
export default function RebuildExample({ title, lead, actions }) {
  const [at, setAt] = useState(44)
  return (
    <Opening ground="white" title={title} lead={lead} actions={actions}>
      <div className="tu-sv-rebuild" style={{ '--at': `${at}%` }}>
        <p className="tu-sv-rebuild-bar">
          <span>An example, before and after</span>
          <b>yourrepairshop.com/brakes</b>
          <span>The address stays</span>
        </p>
        <RepairPages />
        <label>
          <span>Drag from the old page to the new one</span>
          <input
            type="range"
            min="4"
            max="96"
            value={at}
            onChange={event => setAt(Number(event.target.value))}
          />
        </label>
      </div>
    </Opening>
  )
}
