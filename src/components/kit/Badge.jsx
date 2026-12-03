/** A small pill with a green dot: where the studio is, or what a page is. */
export function Badge({ children, dot = true, className = '' }) {
  return (
    <p
      className={`inline-flex items-center gap-2 rounded-full border border-white/[0.16] py-1.5 pl-3 pr-3.5 text-[13px] font-normal text-ink-soft ${className}`.trim()}
    >
      {dot && <span className="h-[7px] w-[7px] rounded-full bg-[var(--live)]" aria-hidden="true" />}
      {children}
    </p>
  )
}
