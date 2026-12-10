const SIZE = 34

/** A small ring drawn to a score out of a hundred. */
export function ScoreRing({ score }) {
  const radius = (SIZE - 4) / 2
  const length = 2 * Math.PI * radius
  return (
    <svg
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      aria-hidden="true"
      className="shrink-0 -rotate-90"
    >
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={radius}
        fill="none"
        stroke="rgba(244,243,238,0.12)"
        strokeWidth="3"
      />
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={radius}
        fill="none"
        stroke="var(--live)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - score / 100)}
      />
    </svg>
  )
}
