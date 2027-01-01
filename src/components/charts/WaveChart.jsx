import { useMemo } from 'react'

const WIDTH = 600
const HEIGHT = 100

function wave(values) {
  const peak = Math.max(1, ...values) * 1.08
  const step = WIDTH / (values.length - 1)
  const y = value => HEIGHT - 3 - (value / peak) * (HEIGHT - 6)
  return values.reduce((path, value, at) => {
    if (!at) return `M0 ${y(value).toFixed(1)}`
    const middle = (at - 0.5) * step
    return `${path}C${middle} ${y(values[at - 1]).toFixed(1)} ${middle} ${y(value).toFixed(1)} ${at * step} ${y(value).toFixed(1)}`
  }, '')
}

/** A line along the floor of its block. Each point is `{key, value, text}`; the text shows on hover. */
export function WaveChart({ points }) {
  const line = useMemo(
    () => (points.length > 1 ? wave(points.map(point => point.value)) : null),
    [points]
  )
  if (!line) return null
  const width = 100 / points.length
  return (
    <div className="console-wave" aria-hidden="true">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
        <path data-part="fill" d={`${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`} />
        <path data-part="line" d={line} vectorEffect="non-scaling-stroke" />
      </svg>
      {points.map((point, at) => (
        <div
          key={point.key}
          className="console-wave-column"
          style={{ left: `${at * width}%`, width: `${width}%` }}
        >
          <span>{point.text}</span>
        </div>
      ))}
    </div>
  )
}
