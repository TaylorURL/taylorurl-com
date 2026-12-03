/** The message shown in a chart's box when there is no data. */
export function EmptyFill({ children }) {
  return (
    <div className="flex items-center justify-center px-5">
      <p className="text-center text-[13px] text-paper-soft">{children}</p>
    </div>
  )
}
