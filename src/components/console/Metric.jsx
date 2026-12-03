import { SkeletonBar } from './SkeletonBar'

/** A label and value pair inside a `<dl>`. */
export function Metric({ label, value, caption, loading }) {
  return (
    <div className="console-metric">
      <dt>{label}</dt>
      <dd>
        {loading ? <SkeletonBar className="my-1 w-14" /> : value}
        {caption && <span>{loading ? <SkeletonBar className="mt-1 w-20" /> : caption}</span>}
      </dd>
    </div>
  )
}
