/** The scrolling part of a card between its head and foot. */
export function PanelBody({ children, className = '' }) {
  return <div className={`console-card-body ${className}`}>{children}</div>
}
