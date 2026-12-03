import { TYPE } from '../../constants/kit/KitStyleConstants'
import { Container } from './Container'
import { Actions } from './Actions'

/**
 * The top of a page: one big rounded card with the headline, a sentence and the two pills,
 * and `media` beside it on a wide screen (under it on a phone).
 */
export function PageIntro({
  title,
  lead,
  actions = true,
  actionLabel,
  note,
  media,
  size = 'page',
  children,
  className = '',
}) {
  return (
    <section className={`wa-hero px-4 pt-4 lg:px-8 lg:pt-8 ${className}`.trim()}>
      <div
        className={`wa-hero-card ${size === 'hero' ? 'wa-hero-card-lg' : ''} relative flex items-center overflow-hidden rounded-[15px] lg:rounded-[25px]`}
      >
        <Container
          className={`relative py-12 sm:py-16 lg:py-24 ${media ? 'grid items-center gap-10 lg:grid-cols-[minmax(0,435px)_minmax(0,1fr)] lg:gap-[64px]' : ''}`}
        >
          <div
            className={`wa-hero-copy min-w-0 ${media ? 'max-w-[640px]' : 'mx-auto max-w-[820px] text-center'}`}
          >
            <h1 className={size === 'hero' ? TYPE.hero : TYPE.display}>{title}</h1>
            {lead && (
              <p
                className={`${TYPE.lead} mt-6 text-white ${media ? 'max-w-[403px]' : 'mx-auto max-w-[560px]'}`}
              >
                {lead}
              </p>
            )}
            {actions && (
              <Actions
                className={`mt-8 ${media ? '' : 'sm:justify-center'}`}
                label={actionLabel}
                place="intro"
              />
            )}
            {note && <p className={`${TYPE.small} mt-5`}>{note}</p>}
            {children}
          </div>
          {media && <div className="wa-hero-media min-w-0">{media}</div>}
        </Container>
      </div>
    </section>
  )
}
