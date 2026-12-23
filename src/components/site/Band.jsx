/**
 * A full-width band. Its ground sets the ink, the lines, the message colours and the buttons of
 * everything inside it.
 *
 * @param {object} props
 * @param {'white' | 'pale' | 'blue' | 'navy'} [props.ground]
 * @param {string} [props.label] Names the band for a screen reader when it has no heading.
 */
export function Band({ ground = 'white', label, className = '', children, ...rest }) {
  return (
    <section className={`tu-band tu-on-${ground} ${className}`.trim()} aria-label={label} {...rest}>
      {children}
    </section>
  )
}
