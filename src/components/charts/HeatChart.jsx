import { Fragment } from 'react'
import { HEAT_DAYS } from '../../utils/console/HeatUtility'

const HOURS = ['Midnight', '6 AM', 'Noon', '6 PM']

// The ramp runs navy to blue to yellow, so the top third is where the yellow starts.
const TURN = 0.6

function shade(value, peak) {
  const share = peak ? value / peak : 0
  const high = share > TURN
  const within = high ? (share - TURN) / (1 - TURN) : share / TURN
  return { 'data-band': high ? 'high' : 'low', style: { '--heat': `${Math.round(within * 100)}%` } }
}

/** A week as seven rows of hours, brighter where more people were on at once. */
export function HeatChart({ rows, peak }) {
  return (
    <div className="console-heat" aria-hidden="true">
      {rows.map((hours, day) => (
        <Fragment key={HEAT_DAYS[day]}>
          <span>{HEAT_DAYS[day].slice(0, 3)}</span>
          {hours.map((value, hour) => (
            <i
              key={hour}
              title={`${HEAT_DAYS[day]} ${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}: ${value} at once`}
              {...shade(value, peak)}
            />
          ))}
        </Fragment>
      ))}
      <span />
      {HOURS.map(name => (
        <span key={name} className="console-heat-hour">
          {name}
        </span>
      ))}
    </div>
  )
}
