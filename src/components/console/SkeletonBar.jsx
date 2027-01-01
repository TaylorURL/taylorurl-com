/** One pulsing placeholder bar, sized by `className` and `height`. */
export function SkeletonBar({ className = '', height = 'h-4' }) {
  return <span aria-hidden="true" className={`console-skeleton ${height} ${className}`} />
}
