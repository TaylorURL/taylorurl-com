import { TYPE } from '../../constants/kit/KitStyleConstants'
import { Container } from './Container'

/** A large centered statement with client quotes in speech bubbles around it. */
export function Statement({ children, bubbles = [] }) {
  return (
    <section
      className="wa-section wa-statement relative overflow-hidden py-[120px] sm:py-[180px] lg:py-[240px]"
      data-reveal
    >
      <ul className="wa-bubbles pointer-events-none absolute inset-0" aria-hidden="true">
        {bubbles.map((text, index) => (
          <li
            key={text}
            className="wa-bubble"
            style={{ '--i': index }}
            data-side={index % 2 ? 'in' : 'out'}
          >
            {text}
          </li>
        ))}
      </ul>
      <Container narrow className="relative">
        <p className={`${TYPE.statement} text-center`}>{children}</p>
      </Container>
    </section>
  )
}
