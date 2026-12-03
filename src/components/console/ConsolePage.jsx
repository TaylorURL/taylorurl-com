import { boardStyle } from '@utils/console/BoardStyleUtility'

/**
 * A section's page: a grid at desk width that fits the screen without scrolling, one column on
 * phones. Takes `areas`, `cols`, `rows` and `gap`.
 */
export function ConsolePage({ children, areas, cols, rows, gap, className = '' }) {
  return (
    <div className={`console-page ${className}`} style={boardStyle({ areas, cols, rows, gap })}>
      {children}
    </div>
  )
}
