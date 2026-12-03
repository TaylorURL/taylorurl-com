/** One figure card, for a flat row of equal figures (`Figures.jsx` promotes one instead). */
export function StatCard({ label, value, caption, tone = 'plain', pulse, loading }) {
  return (
    <div className="console-stat" data-tone={tone}>
      <p className="console-stat-label">
        {pulse && <span className="console-stat-dot" aria-hidden="true" />}
        {label}
      </p>
      {/* Keyed on the state so the figure animates in as a new element. */}
      <p className="console-stat-value" key={loading ? 'waiting' : 'landed'}>
        {loading ? <span aria-hidden="true" className="console-stat-skeleton" /> : value}
      </p>
      <p className="console-stat-caption">{caption}</p>
    </div>
  )
}
