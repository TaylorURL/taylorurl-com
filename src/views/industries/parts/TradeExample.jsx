import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { SceneDrawing } from '@components/scenes/SceneDrawing'
import { exampleFor } from '@constants/towns-and-trades/TradeExampleConstants'
import TradeScene from './TradeScene'
import { TRADE_MAPS, TRADE_SHOTS } from '@constants/towns-and-trades/TradeShotConstants'

// Drawn on the top of the example. The rest are blocks under it.
const ON_TOP = ['bar', 'photo', 'button']

function Block({ part, trade }) {
  return (
    <>
      <p className="tu-ex-title">{part.title}</p>
      {part.kind === 'map' && (
        <>
          <SceneDrawing {...TRADE_MAPS[trade]} size="60 26" className="tu-ex-map" />
          <p>{part.text}</p>
        </>
      )}
      {part.kind === 'shots' && (
        <ul className="tu-ex-shots">
          {part.rows.map(([picture, caption]) => (
            <li key={picture}>
              <SceneDrawing scene={TRADE_SHOTS[picture]} size="24 18" />
              {caption}
            </li>
          ))}
        </ul>
      )}
      {part.kind === 'prices' && (
        <dl>
          {part.rows.map(([name, price]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{price}</dd>
            </div>
          ))}
        </dl>
      )}
      {part.kind === 'list' && (
        <ul>
          {part.rows.map((row, index) => (
            <li key={row}>
              {part.steps && <b>{index + 1}</b>}
              {row}
            </li>
          ))}
        </ul>
      )}
      {part.kind === 'form' && (
        <>
          {part.rows.map(row => (
            <p key={row} className="tu-ex-field">
              {row}
            </p>
          ))}
          <p className="tu-ex-send">{part.send}</p>
        </>
      )}
    </>
  )
}

/**
 * A made-up site for a trade, and the four things that trade's site has to do. Pressing one marks
 * the part of the site that does it.
 *
 * @param {object} props
 * @param {object} props.trade An entry from `TRADES`.
 */
export default function TradeExample({ trade }) {
  const [shown, setShown] = useState(0)
  const frame = useRef(null)

  // On a phone the part can be above the window by the time its line is pressed.
  function show(index) {
    flushSync(() => setShown(index))
    frame.current.querySelector('.is-marked').scrollIntoView({ block: 'nearest' })
  }

  const site = exampleFor(trade.id)
  const [ground, ink, act, actInk] = site.look
  const { parts } = site
  const top = kind => parts.findIndex(part => part.kind === kind)
  const on = index => (index === shown ? 'is-marked' : '')
  const blocks = parts.map((part, index) => ({ part, index }))
  const lower = blocks.filter(({ part }) => !ON_TOP.includes(part.kind))
  // On a phone one block is drawn at a time: the one asked for, or the first.
  const open = lower.some(({ index }) => index === shown) ? shown : lower[0].index
  const barAt = top('bar')
  const photoAt = top('photo')
  const buttonAt = top('button')

  return (
    <div className="tu-ex-stage">
      <div className="tu-ex-needs" role="group" aria-label={`What ${site.who}’s site has to do`}>
        <p>What {site.who}’s site has to do. Press one to see it.</p>
        {trade.needs.map((need, index) => (
          <button
            key={need}
            type="button"
            aria-pressed={index === shown}
            className={index === shown ? 'is-on' : ''}
            onClick={() => show(index)}
          >
            {need}
          </button>
        ))}
      </div>
      <figure
        className="tu-ex"
        ref={frame}
        style={{ '--ex-bg': ground, '--ex-ink': ink, '--ex-act': act, '--ex-act-ink': actInk }}
      >
        <figcaption>Example site for {site.who}. Everything on it is made up.</figcaption>
        {barAt >= 0 && <p className={`tu-ex-bar ${on(barAt)}`}>{parts[barAt].text}</p>}
        <div className="tu-ex-head">
          <p>{site.name}</p>
          <ul>
            {site.menu.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="tu-ex-front">
          <div className="tu-ex-words">
            <p className="tu-ex-headline">{site.headline}</p>
            <p className={`tu-ex-button ${buttonAt >= 0 ? on(buttonAt) : ''}`}>
              {buttonAt >= 0 ? parts[buttonAt].text : site.button}
            </p>
          </div>
          <div className={`tu-ex-picture ${photoAt >= 0 ? on(photoAt) : ''}`}>
            <TradeScene trade={trade.id} />
            {photoAt >= 0 && <p>{parts[photoAt].text}</p>}
          </div>
        </div>
        <div className="tu-ex-blocks">
          {lower.map(({ part, index }) => (
            <div key={index} className={`${on(index)} ${index === open ? 'is-open' : ''}`.trim()}>
              <Block part={part} trade={trade.id} />
            </div>
          ))}
        </div>
      </figure>
    </div>
  )
}
