/** A section's name, with whatever narrows it or acts on it beside it. */
export function PageHead({ title, children }) {
  return (
    <header className="console-head">
      <h1>{title}</h1>
      {children && <div className="console-head-tools">{children}</div>}
    </header>
  )
}
