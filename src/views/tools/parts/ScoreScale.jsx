/**
 * Google's scale, nought to a hundred, with its three bands. `score` is pointed at on it.
 * @param {{ score?: number | null }} props
 */
export function ScoreScale({ score = null }) {
  return (
    <div className="tu-scale" aria-hidden="true">
      <div>
        <div style={{ flex: 50 }}>
          <span>
            Poor <small>0 to 49</small>
          </span>
        </div>
        <div style={{ flex: 40 }}>
          <span>
            Needs work <small>50 to 89</small>
          </span>
        </div>
        <div style={{ flex: 10 }}>
          <span>
            Good <small>90 up</small>
          </span>
        </div>
        {score !== null && <b style={{ left: `${score}%` }} />}
      </div>
    </div>
  )
}
