/**
 * A named grid cell for anything that is not a card. `spaced` sets it off from the boards below it;
 * `scrolls` lets a column of cards run past the cell.
 */
export function Area({ children, area, spaced, scrolls }) {
  return (
    <div
      className="console-area"
      data-spaced={spaced || undefined}
      data-scrolls={scrolls || undefined}
      style={area ? { '--area': area } : undefined}
    >
      {children}
    </div>
  )
}
