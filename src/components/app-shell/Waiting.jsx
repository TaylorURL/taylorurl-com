import { m } from 'framer-motion'
import { waitFade } from '@constants/animations/AnimationConstants'
import { useDeferredWait } from '@hooks/chrome/useDeferredWait'

/**
 * The site's one loading placeholder: a pulsing hairline that fills the screen height so the page
 * does not jump. `useDeferredWait` decides when it shows. The live region starts empty so screen
 * readers only hear about waits that are actually drawn.
 *
 * @param {{visible: boolean, label?: string}} props - `visible` fades the
 *   placeholder in and out. `label` is the line under the mark; without one the
 *   mark stands alone and only a screen reader is told.
 */
export default function Waiting({ visible, label }) {
  return (
    <m.div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-3"
      initial={waitFade.initial}
      animate={visible ? waitFade.animate : waitFade.initial}
      transition={waitFade.transition}
    >
      <span
        aria-hidden="true"
        className="block h-px w-24 animate-pulse rounded-sm bg-[color:var(--paper-ink-faint)]"
      />
      {visible &&
        (label ? (
          <span className="text-[13px] text-[color:var(--paper-ink-faint)]">{label}</span>
        ) : (
          <span className="sr-only">Loading</span>
        ))}
    </m.div>
  )
}

/**
 * `Waiting` for a Suspense fallback, which React shows and hides itself. A short wait is never drawn.
 *
 * @param {{label?: string}} props - As `Waiting`, less `visible`, which this
 *   decides.
 */
export function DeferredWaiting(props) {
  const { visible } = useDeferredWait(true)
  return <Waiting {...props} visible={visible} />
}
