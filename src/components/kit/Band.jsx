/** A full-width tinted band with rounded lower corners. */
export function Band({ children, className = '', label, last = false }) {
  const band = (
    <section
      aria-label={label}
      className={`wa-section wa-band ${last ? '' : 'rounded-b-[25px]'} bg-[var(--tint)] pb-[96px] pt-14 sm:py-[96px] ${className}`
        .replace(/\s+/g, ' ')
        .trim()}
      data-reveal
    >
      {children}
    </section>
  )
  // The last band needs no corners: `.wa-main` clips it to its own rounded bottom.
  return band
}
