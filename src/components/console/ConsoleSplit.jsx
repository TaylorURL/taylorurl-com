/** A list column beside the selected item. The list scrolls on its own from desk width up. */
export function ConsoleSplit({ list, children, area }) {
  return (
    <div
      className="grid min-h-0 items-start gap-4 lg:h-full lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-stretch xl:grid-cols-[24rem_minmax(0,1fr)] 2xl:grid-cols-[28rem_minmax(0,1fr)]"
      style={area ? { '--area': area } : undefined}
    >
      <div className="grid min-h-0 min-w-0 gap-4 lg:h-full lg:auto-rows-[minmax(0,1fr)] [&>*]:min-h-0">
        {list}
      </div>
      <div className="grid min-h-0 min-w-0 gap-4 lg:h-full lg:auto-rows-[minmax(0,1fr)] [&>*]:min-h-0">
        {children}
      </div>
    </div>
  )
}
