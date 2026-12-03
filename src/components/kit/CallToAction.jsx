import { TYPE } from '../../constants/kit/KitStyleConstants'
import { Container } from './Container'
import { Actions } from './Actions'

/** The closing call to action in a blue card. The filled pill is inverted so it shows against the blue. */
export function CallToAction({ title = 'Tell me about the business.', label, className = '' }) {
  return (
    <section
      className={`wa-section px-4 py-12 sm:py-16 lg:px-8 lg:py-[96px] ${className}`.trim()}
      aria-label="Get a price"
      data-reveal
    >
      <div className="wa-cta-card mx-auto max-w-[1376px] overflow-hidden rounded-[15px] lg:rounded-[25px]">
        <Container className="flex flex-col gap-8 py-14 sm:py-20 lg:flex-row lg:items-center lg:justify-between lg:py-[96px]">
          <div className="max-w-[620px]">
            <h2 className={`${TYPE.h2} !text-white`}>{title}</h2>
          </div>
          <Actions className="wa-on-blue shrink-0" label={label} place="cta" />
        </Container>
      </div>
    </section>
  )
}
