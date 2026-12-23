import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@hooks/chrome/useMediaQuery'
import { COMPANY_PHONE } from '@constants/navigation/NavigationConstants'
import { CHANGES, TRADES } from '@constants/home/ExampleConstants'
import ExampleSite from './ExampleSite'
import { Message } from '@components/site/Message'
import Scene from './Scene'

const REPLY_AFTER = 650
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** A stepped line from the message to the part of the site it changed. */
function useChangeLine(stage, key) {
  const [line, setLine] = useState(null)
  const draw = useCallback(() => {
    const root = stage.current
    const from = root?.querySelector('[data-latest]')
    const to = [...(root?.querySelectorAll('.ex [data-mark]') ?? [])].find(
      part => part.getBoundingClientRect().width > 0
    )
    if (!from || !to) {
      setLine(null)
      return
    }
    const box = root.getBoundingClientRect()
    const a = from.getBoundingClientRect()
    const b = to.getBoundingClientRect()
    const frame = root.querySelector('.tu-frame').getBoundingClientRect()
    // It stops at the frame's edge, level with the change, so it never crosses the site's own words.
    if (a.right < frame.left) {
      const x = frame.left - box.left
      const y = Math.min(b.top + b.height / 2, frame.bottom - 24) - box.top
      setLine({
        d: `M${a.right - box.left} ${a.top - box.top + a.height * 0.4}H${x - 24}V${y}H${x}`,
        x,
        y,
      })
    } else {
      const x = Math.min(b.left + b.width / 2, box.right - 14) - box.left
      const y = frame.bottom - box.top
      setLine({ d: `M${a.right - box.left - 28} ${a.top - box.top}V${y + 9}H${x}V${y}`, x, y })
    }
  }, [stage])

  useIsoLayoutEffect(() => {
    draw()
    const watch = new ResizeObserver(draw)
    watch.observe(stage.current)
    document.fonts?.ready.then(draw)
    return () => watch.disconnect()
  }, [draw, key, stage])

  return line
}

/** The first screen: pick a business, send a message, and the site beside it changes. */
export default function ChangeStage({ trade, name, onTrade, onName }) {
  const stage = useRef(null)
  // Opens with one change made, so the page shows what it does before anything is pressed.
  const [sent, setSent] = useState(['hours'])
  const [answered, setAnswered] = useState(1)
  const [latest, setLatest] = useState('hours')
  const still = useMediaQuery('(prefers-reduced-motion: reduce)')
  const waiting = answered < sent.length

  useEffect(() => {
    if (!waiting) return undefined
    const timer = window.setTimeout(
      () => {
        setAnswered(sent.length)
        setLatest(sent[sent.length - 1])
      },
      still ? 0 : REPLY_AFTER
    )
    return () => window.clearTimeout(timer)
  }, [waiting, sent, still])

  const line = useChangeLine(stage, `${trade.key}-${latest}-${answered}-${name}`)
  const next = CHANGES.find(change => !sent.includes(change.id))

  // The last message and starting over both take away the button that was pressed.
  const keepFocus = () =>
    requestAnimationFrame(() =>
      stage.current?.querySelector('.tu-draft').focus({ preventScroll: true })
    )

  const send = id => {
    if (sent.includes(id)) {
      // Already on the site: bring its message back to the end and mark the place again.
      setSent([...sent.filter(entry => entry !== id), id])
      setAnswered(sent.length)
      setLatest(id)
      return
    }
    setAnswered(sent.length)
    setSent([...sent, id])
  }

  const restart = () => {
    setSent(['hours'])
    setAnswered(1)
    setLatest('hours')
    keepFocus()
  }

  return (
    <div className="tu-stage" ref={stage}>
      <div className="tu-frame">
        <div className="tu-frame-bar">
          <label>
            <span>Example site for a</span>
            <select
              value={trade.key}
              onChange={event => onTrade(TRADES.find(entry => entry.key === event.target.value))}
            >
              {TRADES.map(entry => (
                <option key={entry.key} value={entry.key}>
                  {entry.trade}
                </option>
              ))}
            </select>
          </label>
          <label className="tu-frame-name">
            <span>called</span>
            <input
              type="text"
              value={name}
              maxLength={28}
              autoComplete="off"
              placeholder={trade.name}
              onChange={event => onName(event.target.value)}
            />
          </label>
        </div>
        <ExampleSite trade={trade} name={name} changes={sent.slice(0, answered)} latest={latest} />
      </div>

      <div className="tu-talk">
        <div className="tu-log" role="log" aria-label="Example messages">
          {sent.map((id, index) => {
            const [ask, reply] = trade.texts[id]
            const last = index === sent.length - 1
            return (
              <div className="tu-turn" key={id}>
                <Message from="you" data-latest={last ? '' : undefined}>
                  {id === 'photo' && <Scene trade={trade.key} take={1} className="tu-attached" />}
                  {ask}
                </Message>
                <Message from="me">
                  {index < answered ? (
                    reply
                  ) : (
                    <span className="tu-wait">
                      <span className="sr-only">Changing it</span>
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                </Message>
              </div>
            )
          })}
        </div>

        <div className="tu-send">
          {next ? (
            <button
              type="button"
              className="tu-draft"
              onClick={() => {
                send(next.id)
                keepFocus()
              }}
            >
              <span>{trade.texts[next.id][0]}</span>
              <b>Send</b>
            </button>
          ) : (
            <a className="tu-draft" href="#text-me">
              <span>Now send me yours.</span>
              <b>{COMPANY_PHONE}</b>
            </a>
          )}
          <div className="tu-picks" role="group" aria-label="Pick a change to send">
            {CHANGES.map(change => (
              <button
                key={change.id}
                type="button"
                aria-pressed={sent.includes(change.id)}
                data-now={latest === change.id ? '' : undefined}
                onClick={() => send(change.id)}
              >
                {change.label}
              </button>
            ))}
          </div>
          {!next && (
            <button type="button" className="tu-again" onClick={restart}>
              Start over
            </button>
          )}
        </div>
      </div>

      {line && (
        <svg className="tu-line" aria-hidden="true" key={`${line.d}${latest}`}>
          <path d={line.d} pathLength="1" />
          <rect x={line.x - 6} y={line.y - 6} width="12" height="12" />
        </svg>
      )}
    </div>
  )
}
