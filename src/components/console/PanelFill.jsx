/**
 * The part of a card a chart fills. `minHeight` (px) applies only on phones, where the card
 * has no fixed height; at desk width a floor would push the card's foot out of its cell.
 */
export function PanelFill({ children, minHeight = 120 }) {
  return (
    <div className="console-card-fill" style={{ '--fill-floor': `${minHeight}px` }}>
      {children}
    </div>
  )
}
