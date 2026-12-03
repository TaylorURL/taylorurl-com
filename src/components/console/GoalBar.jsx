import { SkeletonBar } from './SkeletonBar'

/** A label over a progress bar filled to `share` (0 to 100). */
export function GoalBar({ label, share, loading }) {
  const filled = loading ? 0 : Math.min(100, Math.max(0, Number(share) || 0))
  return (
    <div className="console-goal">
      <p className="console-goal-label">{loading ? <SkeletonBar className="w-36" /> : label}</p>
      <div
        className="console-goal-bar"
        role="progressbar"
        aria-label={loading ? undefined : label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(filled)}
      >
        <span className="console-goal-fill" style={{ '--to': `${filled}%` }} />
      </div>
    </div>
  )
}
