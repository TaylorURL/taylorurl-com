import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { fadeInUp } from '@constants/animations/AnimationConstants'

/**
 * Lede order: an urgent figure first, then the reader's last pick, then the section's pin.
 * The tile track divides the count evenly, so any number of figures works.
 */

// The flight must be written before paint or the card flashes at its destination first.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

// Ceiling for any one motion; the flight is the longest and still fits.
const FLIGHT_MS = 420

const CHART_W = 320
const CHART_H = 116

/**
 * The column count that splits N tiles evenly, so the last row is never stretched leftovers.
 * The floor keeps two figures from spanning the whole console.
 */
function columnsFor(count, max = 6, min = 3) {
  if (count <= 0) return min
  const rows = Math.ceil(count / max)
  return Math.max(min, Math.min(max, Math.ceil(count / rows)))
}

/** One track for every set, picked by the widest, so stacked sets line up as one grid. */
function columnsForSets(sizes, max, min) {
  return sizes.reduce((widest, size) => Math.max(widest, columnsFor(size, max, min)), min)
}

/** The figures gathered into their sets, in the order the section listed them. */
function bySet(figures) {
  const order = []
  const held = new Map()
  for (const figure of figures) {
    const key = figure.set || ''
    if (!held.has(key)) {
      held.set(key, { key, name: figure.set || null, aside: figure.setAside || null, members: [] })
      order.push(key)
    }
    held.get(key).members.push(figure)
  }
  return order.map(key => held.get(key))
}

function linePath(points, width, height, pad) {
  const values = points.map(point => point.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = high - low || 1
  const step = points.length > 1 ? width / (points.length - 1) : 0
  const placed = points.map((point, at) => [
    at * step,
    pad + (height - pad * 2) * (1 - (point.value - low) / span),
  ])
  const line = placed
    .map(([x, y], at) => `${at ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(' ')
  return { line, area: `${line} L${width.toFixed(2)} ${height} L0 ${height} Z`, placed }
}

/**
 * Animates only on promotion, never on a timed re-read, or the chart is never still.
 */
function Chart({ figure, drawKey, reduced }) {
  const points = figure.room.points
  const [at, setAt] = useState(null)
  const fillId = useRef(`figure-fill-${Math.random().toString(36).slice(2, 9)}`).current
  const geometry = useMemo(() => linePath(points, CHART_W, CHART_H, 6), [points])

  useEffect(() => setAt(null), [drawKey])

  const held = at === null ? null : points[at]
  const marker = at === null ? null : geometry.placed[at]

  return (
    <figure className="figures-chart" data-motion={reduced ? 'off' : 'on'} key={drawKey}>
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        onMouseLeave={() => setAt(null)}
      >
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="figures-chart-area" d={geometry.area} fill={`url(#${fillId})`} />
        <line
          className="figures-chart-base"
          x1="0"
          y1={CHART_H}
          x2={CHART_W}
          y2={CHART_H}
          vectorEffect="non-scaling-stroke"
        />
        <path className="figures-chart-line" d={geometry.line} vectorEffect="non-scaling-stroke" />
        {marker && (
          <>
            <line
              className="figures-chart-guide"
              x1={marker[0]}
              y1="0"
              x2={marker[0]}
              y2={CHART_H}
              vectorEffect="non-scaling-stroke"
            />
            <ellipse
              className="figures-chart-knot"
              cx={marker[0]}
              cy={marker[1]}
              rx="4"
              ry="3.2"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
        {/* Each bucket owns its whole column as a hover target; the line itself is too thin to hit. */}
        {geometry.placed.map(([x], index) => {
          const half = points.length > 1 ? CHART_W / (points.length - 1) / 2 : CHART_W / 2
          return (
            <rect
              key={points[index].at}
              x={Math.max(0, x - half)}
              y="0"
              width={half * 2}
              height={CHART_H}
              fill="transparent"
              onMouseEnter={() => setAt(index)}
            />
          )
        })}
      </svg>
      <figcaption className="figures-chart-ticks">
        {points.map((point, index) => (
          <span key={point.at} data-on={index === (at ?? points.length - 1) ? 'yes' : 'no'}>
            {point.at}
          </span>
        ))}
      </figcaption>
      <p className="figures-chart-readout" data-shown={held ? 'yes' : 'no'} aria-hidden="true">
        <span>{held?.at}</span>
        <b>{held?.text}</b>
      </p>
    </figure>
  )
}

/** What a figure is made of, where it is one share of something. */
function Parts({ figure, promoted }) {
  const whole = figure.room.parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
  return (
    <div className="figures-parts">
      <div className="figures-parts-bar" aria-hidden="true">
        {figure.room.parts.map(part => (
          <span
            key={part.label}
            data-lit={part.key && part.key === promoted ? 'yes' : 'no'}
            data-tone={part.tone || 'plain'}
            style={{ '--share': `${whole ? (Math.max(0, part.value) / whole) * 100 : 0}%` }}
          />
        ))}
      </div>
      <ul className="figures-parts-key">
        {figure.room.parts.map(part => (
          <li key={part.label} data-tone={part.tone || 'plain'}>
            <b>{part.text}</b>
            {part.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Where a figure stands against the thing it is measured out of. */
function Progress({ figure }) {
  const { at, of, target, note } = figure.room
  const ceiling = Math.max(of || 0, at || 0, target || 0) || 1
  // A target at the end of the track says nothing, so it is drawn only when the figure can pass it.
  const marked = target && target < ceiling
  return (
    <div className="figures-progress">
      <div className="figures-progress-bar" aria-hidden="true">
        <span className="figures-progress-fill" style={{ '--to': `${(at / ceiling) * 100}%` }} />
        {marked ? (
          <span
            className="figures-progress-mark"
            style={{ '--at': `${(target / ceiling) * 100}%` }}
          />
        ) : null}
      </div>
      <p className="figures-progress-note">{note}</p>
    </div>
  )
}

function Room({ figure, promoted, drawKey, reduced }) {
  if (!figure.room) return null
  if (figure.room.kind === 'series' && figure.room.points?.length > 1) {
    return <Chart figure={figure} drawKey={drawKey} reduced={reduced} />
  }
  if (figure.room.kind === 'parts' && figure.room.parts?.length) {
    return <Parts figure={figure} promoted={promoted} />
  }
  if (figure.room.kind === 'progress') return <Progress figure={figure} />
  return null
}

function Label({ figure, live }) {
  return (
    <>
      {figure.pulse && live && <span className="figures-dot" aria-hidden="true" />}
      {figure.gloss ? (
        <span className="figures-gloss" tabIndex={0} data-gloss={figure.gloss}>
          {figure.label}
        </span>
      ) : (
        figure.label
      )}
    </>
  )
}

function Lede({ figure, promoted, hold, reduced }) {
  // The fact list doubles as the key, or each part would be printed twice.
  const facts = figure.room?.kind === 'parts' ? [] : figure.facts || []
  return (
    <article
      className="figures-lede"
      ref={hold}
      data-tone={figure.tone || 'plain'}
      data-room={figure.room ? figure.room.kind : 'none'}
    >
      <div className="figures-lede-read">
        <p className="figures-lede-label">
          <Label figure={figure} live={!figure.loading} />
          {figure.window && <span className="figures-window">{figure.window}</span>}
        </p>
        {/* Holds its line height while loading, or tiles resolving shift the page. */}
        <p className="figures-lede-value" key={figure.loading ? 'waiting' : 'landed'}>
          {figure.loading ? <span aria-hidden="true" className="figures-skeleton" /> : figure.value}
        </p>
        {figure.caption && <p className="figures-lede-caption">{figure.caption}</p>}
        {facts.length > 0 && !figure.loading && (
          <ul className="figures-facts">
            {facts.map(([value, of]) => (
              <li key={of}>
                <b>{value}</b>
                {of}
              </li>
            ))}
          </ul>
        )}
      </div>
      {!figure.loading && (
        <Room figure={figure} promoted={promoted} drawKey={figure.key} reduced={reduced} />
      )}
    </article>
  )
}

function Tile({ figure, onPromote, hold }) {
  return (
    <button
      type="button"
      className="figures-tile"
      ref={hold}
      data-tone={figure.tone || 'plain'}
      onClick={() => onPromote(figure.key)}
    >
      {/* Spans, not paragraphs: a button may only hold phrasing content. */}
      <span className="figures-tile-label">
        <Label figure={figure} live={!figure.loading} />
      </span>
      <span className="figures-tile-value" key={figure.loading ? 'waiting' : 'landed'}>
        {figure.loading ? <span aria-hidden="true" className="figures-skeleton" /> : figure.value}
      </span>
      <span className="figures-tile-caption">{figure.caption}</span>
      <span className="figures-tile-open" aria-hidden="true">
        Open
      </span>
    </button>
  )
}

export function Figures({ figures, pinned, busy, note }) {
  const shown = useMemo(() => figures.filter(Boolean), [figures])
  const [picked, setPicked] = useState(null)
  const reduced = useReducedMotion()

  const ledeRef = useRef(null)
  const tiles = useRef(new Map())
  // Start positions of the two swapping cards, measured on click.
  const flight = useRef(null)

  // An urgent figure takes the lede on arrival but yields to a click, or the strip seems broken.
  // The pick survives a re-read but not the figure leaving the strip.
  const urgent = shown.find(figure => figure.urgent)
  const held = picked && shown.some(figure => figure.key === picked) ? picked : null
  const pin = pinned && shown.some(figure => figure.key === pinned) ? pinned : shown[0]?.key
  const ledeKey = held || (urgent ? urgent.key : pin)

  const lede = shown.find(figure => figure.key === ledeKey) || shown[0]
  const rest = shown.filter(figure => figure.key !== lede?.key)

  const promote = useCallback(
    key => {
      if (key === ledeKey) return
      flight.current = {
        into: tiles.current.get(key)?.getBoundingClientRect() || null,
        outOf: ledeRef.current?.getBoundingClientRect() || null,
        leaving: ledeKey,
      }
      setPicked(key)
    },
    [ledeKey]
  )

  // Both cards fly so the reader can track the swap; with reduced motion they just swap.
  useIsomorphicLayoutEffect(() => {
    const leg = flight.current
    flight.current = null
    if (!leg || reduced) return

    const fly = (element, from) => {
      if (!element || !from || typeof element.animate !== 'function') return
      const to = element.getBoundingClientRect()
      if (!to.width || !to.height) return
      element.animate(
        [
          {
            transformOrigin: 'top left',
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${
              from.width / to.width
            }, ${from.height / to.height})`,
            opacity: 0.45,
          },
          { transformOrigin: 'top left', transform: 'none', opacity: 1 },
        ],
        { duration: FLIGHT_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      )
    }

    fly(ledeRef.current, leg.into)
    fly(tiles.current.get(leg.leaving), leg.outOf)
  }, [ledeKey, reduced])

  if (!lede) return null

  const sets = bySet(rest)
  const named = sets.length > 1 || Boolean(sets[0]?.name)
  const cols = columnsForSets(
    sets.map(set => set.members.length),
    6,
    3
  )

  return (
    <m.div {...fadeInUp} className="figures" aria-busy={busy}>
      {note && <p className="figures-note">{note}</p>}
      <Lede figure={lede} promoted={lede.key} hold={ledeRef} reduced={reduced} />
      {rest.length > 0 && (
        <div className="figures-support" style={{ '--cols': cols }}>
          {sets.map(set => (
            <Fragment key={set.key}>
              {named && set.name && (
                <p className="figures-set">
                  {set.name}
                  {set.aside && <span className="figures-window">{set.aside}</span>}
                </p>
              )}
              {set.members.map(figure => (
                <Tile
                  key={figure.key}
                  figure={figure}
                  onPromote={promote}
                  hold={node => {
                    if (node) tiles.current.set(figure.key, node)
                    else tiles.current.delete(figure.key)
                  }}
                />
              ))}
            </Fragment>
          ))}
        </div>
      )}
    </m.div>
  )
}
