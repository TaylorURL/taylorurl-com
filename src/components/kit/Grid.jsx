/** A grid of cards, as many columns as the screen has room for. */
export function Grid({ cols = 3, className = '', children }) {
  const tracks = {
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-2 lg:grid-cols-3',
    4: 'sm:grid-cols-2 lg:grid-cols-4',
  }[cols]
  return (
    <div className={`wa-stagger grid gap-5 lg:gap-6 ${tracks} ${className}`.trim()}>{children}</div>
  )
}
