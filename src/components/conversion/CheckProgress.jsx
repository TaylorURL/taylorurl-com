import { useState } from 'react'
import { MINUTE_MS, clock, scaleOf } from '@utils/tools/ProgressUtility'

const TICKS = [10, 20, 30, 40, 50, 60]

/**
 * Progress for a check that takes about a minute, drawn on the time it is taking. Each stage fills
 * the scale from when it began to when it ended, and the hand stands at now.
 *
 * @param {object} props
 * @param {string} props.address The address being read, shown as typed.
 * @param {number} props.elapsed Milliseconds since the run started.
 * @param {string[]} props.stages The stages, in the order they finish.
 * @param {number} props.at Index of the stage in hand.
 * @param {string} [props.note] What the reader is told about the wait.
 */
export default function CheckProgress({ address, elapsed, stages, at, note }) {
  const current = Math.min(Math.max(at, 0), stages.length - 1)
  const [began, setBegan] = useState([0])
  if (began.length <= current) {
    setBegan([...began, ...Array(current + 1 - began.length).fill(elapsed)])
  }

  const scale = scaleOf(elapsed)
  const along = ms => `${(ms / scale) * 100}%`

  return (
    <div className="tu-check">
      <p className="tu-check-what">
        Checking <b>{address}</b>
      </p>

      <div
        className="tu-check-bar"
        role="progressbar"
        aria-label="The check"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext="Working"
      >
        {began.slice(0, current + 1).map((from, index) => (
          <i
            key={stages[index]}
            style={{ left: along(from), width: along((began[index + 1] ?? elapsed) - from) }}
          />
        ))}
        {TICKS.map(second => (
          <span
            key={second}
            className={second * 1000 < elapsed ? 'is-past' : undefined}
            style={{ right: `${100 - ((second * 1000) / scale) * 100}%` }}
          >
            {second === MINUTE_MS / 1000 ? '1 min' : second}
          </span>
        ))}
        <b aria-hidden="true" style={{ left: along(elapsed) }}>
          <small>{clock(elapsed)}</small>
        </b>
      </div>

      <ol className="tu-check-stages">
        {stages.map((label, index) => (
          <li
            key={label}
            className={index < current ? 'is-done' : index === current ? 'is-now' : undefined}
          >
            {label}
            <span aria-hidden="true">
              {index < current && clock(began[index + 1] ?? elapsed)}
              {index === current && 'Now'}
            </span>
          </li>
        ))}
      </ol>

      {note && <p className="tu-check-note">{note}</p>}

      <p role="status" aria-live="polite" className="sr-only">
        {stages[current]}
      </p>
    </div>
  )
}
