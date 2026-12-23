/**
 * An article drawn to length: one unit of width for each minute, cut where its headings fall.
 * @param {{ frame: { parts: Array<{ words: number }>, minutes: number } }} props
 */
export function LengthBar({ frame }) {
  return (
    <span className="tu-length">
      <span className="tu-length-bar" style={{ '--mins': frame.minutes }} aria-hidden="true">
        {frame.parts.map((part, index) => (
          <i key={index} style={{ flexGrow: part.words }} />
        ))}
      </span>
      {frame.minutes} min
    </span>
  )
}
