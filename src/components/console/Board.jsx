import { boardStyle } from '@utils/console/BoardStyleUtility'

/** A grid inside a page, laid out like ConsolePage. */
export function Board({ children, areas, cols, rows, area }) {
  const style = boardStyle({ areas, cols, rows })
  style['--area'] = area
  return (
    <div className="console-board" style={style}>
      {children}
    </div>
  )
}
