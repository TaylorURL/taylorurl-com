import { boardStyle } from '@utils/console/BoardStyleUtility'

/**
 * A section's page: at desk width a grid that fills the window, one column on phones. Takes `areas`,
 * `cols` and `rows`; `min` is the height it keeps on a short window, where the work scrolls instead.
 */
export function ConsolePage({ children, areas, cols, rows, min }) {
  const style = boardStyle({ areas, cols, rows })
  if (min) style['--page-min'] = min
  return (
    <div className="console-page" style={style}>
      {children}
    </div>
  )
}
