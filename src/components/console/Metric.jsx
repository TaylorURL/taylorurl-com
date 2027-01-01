import { SkeletonBar } from './SkeletonBar'

/** A label and value pair inside a `<dl>`. */
export function Metric({ label, value, loading }) {
  return (
    <div className="console-metric">
      <dt>{label}</dt>
      <dd>{loading ? <SkeletonBar className="w-24" /> : value}</dd>
    </div>
  )
}
