import { SkeletonBar } from './SkeletonBar'

/**
 * A console block. `color` paints it (blue, navy, yellow, green or red; pale without one), `span` is
 * its share of the page's twelve columns from laptop width up, and `rows` how many rows it stands over.
 */
export function Panel({
  title,
  aside,
  note,
  children,
  className = '',
  busy,
  loading,
  color,
  span,
  rows,
}) {
  return (
    <section
      aria-busy={busy || loading || undefined}
      className={`console-card ${className}`}
      data-color={color}
      data-span={span}
      data-rows={rows}
    >
      {title && (
        <header className="console-card-head">
          <h2>{title}</h2>
          {/* While loading, the aside shows a placeholder so it never reads as an empty count. */}
          {loading ? <SkeletonBar className="w-16" /> : aside && <p>{aside}</p>}
          {note && <p className="console-card-note">{note}</p>}
        </header>
      )}
      {children}
    </section>
  )
}
