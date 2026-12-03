import { SkeletonBar } from './SkeletonBar'

/**
 * A row of tabs for a section's views; tabs wrap rather than scroll so none are hidden.
 * A tab's `count` shows a placeholder while loading.
 */
export function ViewNav({ views, current, onPick, label, loading }) {
  return (
    <nav className="console-views" aria-label={label}>
      {views.map(view => (
        <button
          key={view.key}
          type="button"
          onClick={() => onPick(view.key)}
          aria-current={current === view.key ? 'page' : undefined}
        >
          <span className="console-views-name">{view.label}</span>
          {view.count === undefined ? null : view.loading || loading ? (
            <SkeletonBar className="w-5" height="h-2.5" />
          ) : (
            <span className="console-views-count">{view.count}</span>
          )}
        </button>
      ))}
    </nav>
  )
}
