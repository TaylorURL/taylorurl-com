/** How much of a whole, as a filled track. It is decoration: the words beside it carry the figure. */
export function Track({ share }) {
  const held = Math.min(100, Math.max(0, share || 0))
  return (
    <div className="console-track" aria-hidden="true">
      <span style={{ width: `${held}%` }} />
    </div>
  )
}
