/**
 * A ring drawn to a score out of a hundred, in the colour of the band Google
 * files it under. A score that did not come back is an empty track.
 *
 * @param {object} props
 * @param {number | null} props.score - The score, or nothing.
 * @param {string} props.stroke - The band's colour.
 * @param {number} [props.size] - Its width and height, in pixels.
 * @param {number} [props.width] - The width of the ring.
 */
export function PageSpeedRing({ score, stroke, size = 34, width = 3 }) {
  const radius = (size - width - 1) / 2
  const length = 2 * Math.PI * radius
  const share = typeof score === 'number' ? Math.max(0, Math.min(score, 100)) / 100 : 0
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="shrink-0 -rotate-90"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(244,243,238,0.12)"
        strokeWidth={width}
      />
      {share > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - share)}
        />
      )}
    </svg>
  )
}
