/** A list column beside the selected item. The list scrolls on its own from desk width up. */
export function ConsoleSplit({ list, children, area }) {
  return (
    <div className="console-split" style={area ? { '--area': area } : undefined}>
      <div className="console-split-side">{list}</div>
      <div className="console-split-side">{children}</div>
    </div>
  )
}
