import { useEffect, useRef, useState } from 'react'

const FIRST_TOUCHES = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel']
const NEAR = '400px'

/** Resolves once the visitor has done something and `element` is close to the screen. */
function wanted(element, signal) {
  const touched = new Promise(done => {
    for (const name of FIRST_TOUCHES)
      window.addEventListener(name, done, { once: true, passive: true, signal })
  })
  const near = new Promise(done => {
    const watch = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && done(watch.disconnect()),
      { rootMargin: NEAR }
    )
    watch.observe(element)
    signal.addEventListener('abort', () => watch.disconnect())
  })
  return Promise.all([touched, near])
}

const prefersStill = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData

/**
 * Puts the live model over a still. The model is fetched only once the visitor moves, so it never
 * holds up the page, and the still stays when motion is unwanted or WebGL is missing.
 *
 * @param {object} options
 * @param {import('react').RefObject<HTMLElement>} options.stageRef
 * @param {import('react').RefObject<HTMLCanvasElement>} options.canvasRef
 * @param {object} options.view An entry of `REGISTER_VIEWS`.
 * @param {{ src: string, price: string, unit: string }} options.sale
 * @param {(live: object) => void | (() => void)} [options.onReady] Gets the running model.
 * @returns {boolean} Whether the live model is the one to show.
 */
export function useLiveRegister({ stageRef, canvasRef, view, sale, onReady }) {
  const [moving, setMoving] = useState(false)
  const live = useRef(null)
  const latest = useRef({ sale, onReady })
  latest.current = { sale, onReady }

  useEffect(() => {
    if (prefersStill()) return undefined
    const ended = new AbortController()
    const { signal } = ended
    let tidy
    const stop = () => {
      tidy?.()
      tidy = undefined
      live.current?.stop()
      live.current = null
      if (!signal.aborted) setMoving(false)
    }
    wanted(stageRef.current, signal)
      .then(() => import('@services/register/LiveRegisterService'))
      .then(({ liveRegister }) =>
        signal.aborted
          ? null
          : liveRegister({
              stage: stageRef.current,
              canvas: canvasRef.current,
              view,
              sale: latest.current.sale,
              onMoving: setMoving,
              onGiveUp: stop,
            })
      )
      .then(model => {
        if (signal.aborted) {
          model?.stop()
          return
        }
        live.current = model
        model.ring(latest.current.sale)
        tidy = latest.current.onReady?.(model) ?? undefined
      })
      // The still is already the whole picture, so a model that can't load is nothing to report.
      .catch(stop)
    return () => {
      ended.abort()
      stop()
    }
  }, [stageRef, canvasRef, view])

  useEffect(() => {
    live.current?.ring(sale)
  }, [sale])

  return moving
}
