import { useState } from 'react'
import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import DrawingStyles from './DrawingStyles'

const COPY = HOME.tracking

/**
 * The way from an ad to a job, with the stop that is counted as a conversion marked.
 *
 * @param {object} props
 * @param {boolean} [props.still] A small picture of it repaired, with nothing to press.
 * @param {import('react').ReactNode} [props.children] What stands beside the switch.
 */
export default function Trail({ still = false, children }) {
  const [state, setState] = useState(COPY.states[1])

  return (
    <>
      <DrawingStyles />
      {!still && (
        <div className="tw-head">
          {children}
          <div className="tw-switch" role="group" aria-label="The tracking">
            {COPY.states.map(each => (
              <button
                key={each.key}
                type="button"
                aria-pressed={each === state}
                className={each === state ? 'is-on' : undefined}
                onClick={() => setState(each)}
              >
                {each.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className={`tw-trail is-${still ? 'still' : state.key}`}>
        <ol>
          {COPY.stops.map((stop, index) => (
            <li key={stop} className={index === state.at ? 'is-counted' : undefined}>
              <b>{stop}</b>
              {index === state.at && <span>Counted as a conversion</span>}
            </li>
          ))}
        </ol>
        {!still && <p aria-live="polite">{state.note}</p>}
      </div>
    </>
  )
}
