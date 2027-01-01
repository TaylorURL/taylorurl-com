import { BigFigure } from './BigFigure'

/** One figure in its own block, for a row of them. */
export function StatCard({ label, value, caption, color, loading }) {
  return (
    <section className="console-card console-stat" data-color={color}>
      <h2 className="console-stat-label">{label}</h2>
      <BigFigure value={value} size="md" loading={loading} />
      {caption && !loading && <p className="console-stat-caption">{caption}</p>}
    </section>
  )
}
