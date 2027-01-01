import { useState } from 'react'
import { clock, scaleOf } from '@utils/tools/ProgressUtility'

/**
 * Progress for a check that takes about a minute: the time so far, and each stage with the time it
 * was finished at.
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

  return (
    <div className="tu-check">
      <p className="tu-check-what">
        <span>
          Checking <b>{address}</b>
        </span>
        <b aria-hidden="true">{clock(elapsed)}</b>
      </p>

      <div
        className="tu-check-bar"
        role="progressbar"
        aria-label="The check"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext="Working"
      >
        <i style={{ width: `${(elapsed / scaleOf(elapsed)) * 100}%` }} />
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
