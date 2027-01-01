/** A status word on its own pill, coloured by `tone`. */
export function Badge({ tone = 'plain', title, children }) {
  return (
    <span className="console-badge" data-tone={tone} title={title}>
      {children}
    </span>
  )
}
