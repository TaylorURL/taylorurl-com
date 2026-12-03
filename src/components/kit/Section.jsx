import { Container } from './Container'

/** One band of a page. */
export function Section({
  className = '',
  inner = '',
  narrow = false,
  id,
  label,
  tight = false,
  children,
}) {
  const space = tight ? 'py-10 sm:py-12' : 'py-16 sm:py-20 lg:py-[96px]'
  return (
    <section
      id={id}
      aria-label={label}
      className={`wa-section ${space} ${className}`.trim()}
      data-reveal
    >
      <Container narrow={narrow} className={inner}>
        {children}
      </Container>
    </section>
  )
}
