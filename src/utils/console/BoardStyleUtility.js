// `areas` is a list of row strings, as `grid-template-areas` reads them.
export function boardStyle({ areas, cols, rows, gap }) {
  const style = {}
  if (areas) style['--board-areas'] = areas.map(row => `"${row}"`).join(' ')
  if (cols) style['--board-cols'] = cols
  if (rows) style['--board-rows'] = rows
  // Set on the element, not a variable, so it does not inherit into nested boards.
  if (gap !== undefined) style.gap = gap
  return style
}
