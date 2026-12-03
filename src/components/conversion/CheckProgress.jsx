import { Check } from 'lucide-react'
import { CARD, TYPE } from '@constants/kit/KitStyleConstants'
import { clock, creep } from '@utils/tools/ProgressUtility'

/**
 * Progress for a check that takes about a minute. The bar is an estimate that never fills until
 * the report arrives; the elapsed clock is exact.
 *
 * @param {object} props
 * @param {string} props.address The address being read, shown as typed.
 * @param {number} props.elapsed Milliseconds since the run started.
 * @param {string[]} props.stages The stages, in the order they finish.
 * @param {number} props.at Index of the stage in hand.
 * @param {string} [props.note] What the reader is told about the wait.
 */
export default function CheckProgress({ address, elapsed, stages, at, note }) {
  const share = creep(elapsed)
  const current = Math.min(Math.max(at, 0), stages.length - 1)

  return (
    <div className={`${CARD} p-6 sm:p-8`}>
      <p className={TYPE.label}>Checking</p>
      <p className="mt-1.5 break-all text-[17px] font-medium text-ink">{address}</p>

      <div className="mt-7 flex items-baseline justify-between gap-4">
        <span className={TYPE.small}>Elapsed</span>
        <span aria-hidden="true" className="text-[15px] font-medium tabular-nums text-ink">
          {clock(elapsed)}
        </span>
      </div>

      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext="Working"
      >
        {/* State updates four times a second; the short CSS transition keeps the bar from stepping. */}
        <div
          className="h-full w-full origin-left rounded-full bg-[var(--blue)] transition-transform duration-200 ease-linear"
          style={{ transform: `scaleX(${share})` }}
        />
      </div>

      <ol className="mt-7 space-y-3.5">
        {stages.map((label, index) => {
          const done = index < current
          const inHand = index === current
          return (
            <li key={label} className="flex items-start gap-3">
              <span className="mt-[3px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.06]">
                {done ? (
                  <Check
                    className="h-3 w-3 text-[color:var(--link)]"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`block h-1.5 w-1.5 rounded-full ${
                      inHand ? 'bg-[var(--blue)]' : 'bg-white/[0.18]'
                    }`}
                  />
                )}
              </span>
              <span
                className={`text-[15px] leading-[1.55] ${inHand ? 'text-ink' : 'text-ink-mute'}`}
              >
                {label}
              </span>
            </li>
          )
        })}
      </ol>

      {note && <p className={`${TYPE.small} mt-7`}>{note}</p>}

      <p role="status" aria-live="polite" className="sr-only">
        {stages[current]}
      </p>
    </div>
  )
}
