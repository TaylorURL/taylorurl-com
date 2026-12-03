/** A named grid cell for anything that is not a card. */
export function Area({ children, area, className = '' }) {
  return (
    <div
      className={`flex min-h-0 min-w-0 flex-col gap-4 ${className}`}
      style={area ? { '--area': area } : undefined}
    >
      {children}
    </div>
  )
}
