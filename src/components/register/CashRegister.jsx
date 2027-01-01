import { useRef } from 'react'
import { REGISTER_STILL_WIDTHS, registerStillSrc } from '@constants/register/RegisterConstants'
import { useLiveRegister } from '@hooks/register/useLiveRegister'
import './CashRegister.css'

/**
 * The studio's cash register: a still that can be turned once the live model is in.
 *
 * @param {object} props
 * @param {object} props.view An entry of `REGISTER_VIEWS`.
 * @param {string} props.still The still's name, as `registerStillSrc` takes it.
 * @param {{ src: string, price: string, unit: string }} props.sale What the live model shows.
 * @param {string} props.alt
 * @param {string} props.sizes How wide it is drawn, as the `sizes` attribute takes it.
 * @param {boolean} [props.eager] For a picture in the first screen.
 * @param {(live: object) => void | (() => void)} [props.onReady] Gets the live model. It must
 *   stay the same function between renders.
 */
export function CashRegister({ view, still, sale, alt, sizes, eager = false, onReady }) {
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const moving = useLiveRegister({ stageRef, canvasRef, view, sale, onReady })

  return (
    <div ref={stageRef} className="tu-register" data-moving={moving || undefined}>
      <img
        src={registerStillSrc(still, REGISTER_STILL_WIDTHS[1])}
        srcSet={REGISTER_STILL_WIDTHS.map(wide => `${registerStillSrc(still, wide)} ${wide}w`).join(
          ', '
        )}
        sizes={sizes}
        width={view.width}
        height={view.height}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'low'}
        decoding={eager ? 'sync' : 'async'}
        draggable={false}
      />
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  )
}
