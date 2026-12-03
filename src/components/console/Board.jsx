import { boardStyle } from '@utils/console/BoardStyleUtility'

/** A grid inside a page, laid out like ConsolePage. */
export function Board({ children, areas, cols, rows, area, className = '' }) {
  const style = boardStyle({ areas, cols, rows })
  if (area) style['--area'] = area
  return (
    <div className={`console-board ${className}`} style={style}>
      {children}
    </div>
  )
}
