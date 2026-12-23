import { HOME } from '@constants/taylorwebsite/TaylorwebsiteHomeConstants'
import DrawingStyles from './DrawingStyles'

const COPY = HOME.outbound
const STEPS = Array.from({ length: 10 }, (_, index) => index + 1)

/** A new sending domain's volume, drawn as the stair it climbs. It has no scale: each one differs. */
export default function Stair({ still = false }) {
  return (
    <div className={still ? 'tw-stair is-still' : 'tw-stair'}>
      <DrawingStyles />
      <div aria-hidden="true">
        {STEPS.map(step => (
          <i key={step} style={{ height: `${step * 10}%` }} />
        ))}
      </div>
      <p>
        <span>{COPY.first}</span>
        <span>{COPY.last}</span>
      </p>
    </div>
  )
}
