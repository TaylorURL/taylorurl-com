import { SkeletonBar } from './SkeletonBar'

/** The number a block is about. Commas are set apart, because the tight spacing would swallow them. */
export function BigFigure({ value, size, loading }) {
  if (loading) {
    return (
      <p className="console-big" data-size={size}>
        <SkeletonBar className="w-[2.2em] max-w-full" height="h-[0.8em]" />
      </p>
    )
  }
  const text = String(value)
  // A mark takes about half a digit, so the figure can be held to the width of its block.
  const room = [...text].reduce((sum, one) => sum + (/[,.:\s]/.test(one) ? 0.5 : 1), 0)
  return (
    <p className="console-big" data-size={size} style={{ '--room': Math.max(1, room) }}>
      {text.split(/([,.:])/).map((piece, at) => (at % 2 ? <i key={at}>{piece}</i> : piece))}
    </p>
  )
}
