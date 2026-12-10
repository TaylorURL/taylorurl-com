import { boardStyle } from '@utils/console/BoardStyleUtility'

/**
 * A section's page: a grid at desk width that fits the screen without scrolling, one column on
 * phones. Takes `areas`, `cols` and `rows`.
 */
export function ConsolePage({ children, areas, cols, rows, className = '' }) {
  return (
    <div className={`console-page ${className}`} style={boardStyle({ areas, cols, rows })}>
      {children}
    </div>
  )
}
