/** The message shown in a chart's box when there is no data. */
export function EmptyFill({ children }) {
  return (
    <div className="flex items-center justify-center">
      <p className="console-none">{children}</p>
    </div>
  )
}
