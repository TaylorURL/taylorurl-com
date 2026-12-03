/** Sets colour only, from `--accent-loud`, which each ground defines; both steps clear 4.5:1. */
export function AccentGradient({ children, className = '' }) {
  return (
    <span className={className} style={{ color: 'var(--accent-loud)' }}>
      {children}
    </span>
  )
}
