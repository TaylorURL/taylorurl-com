/** Pills that switch a list or a section. A tab's `count` waits for its read. */
export function PillTabs({ views, current, onPick, label }) {
  return (
    <nav className="console-head-tools" aria-label={label}>
      {views.map(view => (
        <button
          key={view.key}
          type="button"
          className="console-pill"
          onClick={() => onPick(view.key)}
          aria-current={current === view.key ? 'page' : undefined}
        >
          {view.label}
          {view.count === undefined || view.loading ? null : <span>{view.count}</span>}
        </button>
      ))}
    </nav>
  )
}
