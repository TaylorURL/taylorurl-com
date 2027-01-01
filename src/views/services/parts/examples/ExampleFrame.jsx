/**
 * A made-up business's screen, drawn to show what the service does. Its caption says it is one.
 *
 * @param {object} props
 * @param {string} props.caption
 */
export function ExampleFrame({ caption, className = '', children }) {
  return (
    <figure className={`tu-ex ${className}`.trim()}>
      <figcaption>{caption}</figcaption>
      {children}
    </figure>
  )
}
