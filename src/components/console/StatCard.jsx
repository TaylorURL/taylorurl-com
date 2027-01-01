/** One figure, for a flat row of equal figures (`Figures.jsx` promotes one instead). */
export function StatCard({ label, value, caption, tone = 'plain', loading }) {
  return (
    <div className="console-stat" data-tone={tone}>
      <p className="console-stat-label">{label}</p>
      {/* Keyed on the state so the figure animates in as a new element. */}
      <p className="console-stat-value" key={loading ? 'waiting' : 'landed'}>
        {loading ? <span aria-hidden="true" className="console-stat-skeleton" /> : value}
      </p>
      {caption && <p className="console-stat-caption">{caption}</p>}
    </div>
  )
}
