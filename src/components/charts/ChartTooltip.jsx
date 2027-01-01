/** The shared tooltip for console charts: the bucket, then one row per series. */
export function ChartTooltip({ title, rows }) {
  return (
    <div className="console-tooltip">
      <p>{title}</p>
      <ul>
        {rows.map(row => (
          <li key={row.label}>
            {row.color && <i aria-hidden="true" style={{ '--series': row.color }} />}
            {row.label}
            <b>{row.value}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
