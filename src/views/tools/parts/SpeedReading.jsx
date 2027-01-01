import { useEffect, useRef } from 'react'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { BANDS } from '../../../constants/tools/BandConstants'
import { ScoreScale } from './ScoreScale'

// Usable frames are described by the moment the strip was marked at, since the two marks name different things.
const SHOWS = {
  blank: 'nothing on the screen yet',
  painting: 'the page partly drawn',
  painted: 'the page on the screen',
  usable: {
    largest_contentful_paint: 'the main content showing',
    speed_index: 'most of the page drawn',
  },
}

// The frames are one load on Google's fast connection; the timings are Google's estimate for a phone. The note says which is which.
const STRIP_NOTE =
  "Google's test recorded the screen as your page loaded over Google's own fast connection."

const MARK_NOTES = {
  largest_contentful_paint: 'The marked frame is the first with the main content showing.',
  speed_index: 'The marked frame is the first with most of the page drawn.',
}

const PHONE_NOTE =
  'On a mid-range phone over a slower mobile connection, Google expects that to take'

/** What one frame shows, said for somebody who cannot see it. */
function frameAlt(frame, mark) {
  const shows = frame.phase === 'usable' ? SHOWS.usable[mark] : SHOWS[frame.phase]
  return `At ${frame.time}, ${shows || SHOWS.painted}`
}

/** The score as large as the screen takes it, and what it means. */
export function SpeedScore({ reading, onAgain }) {
  const band = BANDS[reading.band] ?? BANDS.plain
  const said = useRef(null)

  // The answer stands where the form was, so whoever sent the form is taken to it.
  useEffect(() => said.current?.focus({ preventScroll: true }), [])

  return (
    <>
      <div className="tu-speed-score">
        <p
          className={`tu-speed-figure ${reading.score === null ? 'is-none' : ''}`.trim()}
          ref={said}
          tabIndex={-1}
        >
          <span className="sr-only">Mobile performance: </span>
          {reading.score ?? band.label}
          {reading.score !== null && (
            <span className="sr-only"> out of a hundred. {band.label}.</span>
          )}
        </p>
        <div>
          <p className="tu-speed-host">{reading.host}</p>
          <Answer>{band.means}</Answer>
          <button type="button" className="tu-act is-line" onClick={onAgain}>
            Check another address
          </button>
        </div>
      </div>
      <ScoreScale score={reading.score} />
    </>
  )
}

// Times under frames are hidden from screen readers because the alt text already says them.
function Filmstrip({ strip, host }) {
  const note = [STRIP_NOTE]
  if (MARK_NOTES[strip.mark]) {
    note.push(MARK_NOTES[strip.mark])
    if (strip.phoneAt) note.push(`${PHONE_NOTE} ${strip.phoneAt}.`)
  }

  return (
    <Band ground="navy" className="tu-film">
      <Answer as="h2">What Google&rsquo;s test showed, frame by frame</Answer>
      <ol
        aria-label={`The test load of ${host}, frame by frame`}
        aria-describedby="speed-check-filmstrip-note"
      >
        {strip.frames.map(frame => (
          <li key={frame.at} className={frame.marked ? 'is-marked' : undefined}>
            <img
              src={frame.src}
              alt={frameAlt(frame, strip.mark)}
              width={strip.width ?? undefined}
              height={strip.height ?? undefined}
              loading="lazy"
              decoding="async"
            />
            <span aria-hidden="true">{frame.time}</span>
          </li>
        ))}
      </ol>
      <p id="speed-check-filmstrip-note">{note.join(' ')}</p>
    </Band>
  )
}

/** What to fix, longest wait first, each drawn as long as the seconds it would save. */
function Fixes({ opportunities, short, goodFloor }) {
  const most = Math.max(...opportunities.map(entry => entry.savings), 0.1)
  return (
    <Band ground="white" className="tu-fixes">
      <Answer as="h2" size="large">
        What to fix, in order
      </Answer>
      {opportunities.length > 0 && (
        <ol>
          {opportunities.map(entry => (
            <li key={entry.title}>
              <h3>{entry.title}</h3>
              <p>
                <i aria-hidden="true" style={{ width: `${(entry.savings / most) * 100}%` }} />
                <b>{entry.savings}s</b> <span className="sr-only">saved</span>
              </p>
            </li>
          ))}
        </ol>
      )}
      {short.length > 0 && (
        <p className="tu-fixes-short">
          Also short of good:{' '}
          {short.map((entry, index) => (
            <span key={entry.label}>
              {index > 0 && ', '}
              {entry.label} <b>{entry.value}</b>
            </span>
          ))}
          . Anything under {goodFloor} sits below the band Google calls good.
        </p>
      )}
    </Band>
  )
}

/** Everything under the score. */
export function SpeedReport({ reading }) {
  const { opportunities, short, metrics, categories, shot, verify } = reading
  return (
    <>
      {(opportunities.length > 0 || short.length > 0) && (
        <Fixes opportunities={opportunities} short={short} goodFloor={reading.goodFloor} />
      )}
      {reading.filmstrip && <Filmstrip strip={reading.filmstrip} host={reading.host} />}
      <Band ground="pale" className="tu-report">
        <Answer as="h2">The same report, in full</Answer>
        <dl className="tu-report-scores">
          {categories.map(category => (
            <div key={category.label}>
              <dt>{category.label}</dt>
              <dd className={category.value === null ? 'is-none' : undefined}>
                {category.value ?? BANDS.plain.label}
              </dd>
            </div>
          ))}
        </dl>
        <div>
          {metrics.length > 0 && (
            <>
              <h3>What the score is built from</h3>
              <dl className="tu-report-times">
                {metrics.map(metric => (
                  <div key={metric.label}>
                    <dt>{metric.label}</dt>
                    <dd>{metric.display}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <p>
            {verify.lead} <a href={verify.href}>{verify.link}</a>. {verify.tail}
          </p>
        </div>
        {shot && (
          <figure>
            <img
              src={shot}
              alt={`The home page at ${reading.host}`}
              width="800"
              height="750"
              loading="lazy"
              decoding="async"
            />
            <figcaption>The page as it loaded</figcaption>
          </figure>
        )}
      </Band>
    </>
  )
}
