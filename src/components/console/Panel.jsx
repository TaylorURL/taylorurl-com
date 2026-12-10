import { m } from 'framer-motion'
import { fadeInUp } from '@constants/animations/AnimationConstants'
import { SkeletonBar } from './SkeletonBar'

/** A console card: a head with `title`, `aside` and `note`, then the children. */
export function Panel({
  title,
  aside,
  note,
  children,
  className = '',
  busy,
  loading,
  area,
  style,
}) {
  return (
    <m.section
      {...fadeInUp}
      aria-busy={busy || loading}
      className={`console-card ${className}`}
      style={area ? { '--area': area, ...style } : style}
    >
      <header className="console-card-head">
        <h2>{title}</h2>
        {/* While loading, the aside shows a placeholder so it never reads as an empty count. */}
        {(loading || aside) && (
          <div className="flex min-w-0 items-center gap-3">
            {loading ? (
              <p>
                <SkeletonBar className="w-16" />
              </p>
            ) : (
              aside && <p>{aside}</p>
            )}
          </div>
        )}
        {note && <p className="console-card-note">{note}</p>}
      </header>
      {children}
    </m.section>
  )
}
