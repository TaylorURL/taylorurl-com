import { TYPE } from '../../constants/kit/KitStyleConstants'
import { Container } from './Container'
import { TextLink } from './TextLink'

/**
 * A two-column feature row: headline, paragraph and link on one side, a picture on the other.
 * `flip` swaps sides, `accent` colors one headline word blue, `deep` sets it on a full-width white slab.
 */
export function FeatureRow({ title, accent, body, link, media, flip = false, deep = false, id }) {
  const words = accent && title.includes(accent) ? title.split(accent) : null
  return (
    <section
      id={id}
      // On the dark site, a deep row is a white slab with dark ink.
      // freely", dark on the cream). On TaylorURL's dark ground the opposite is
      // the light sheet, so a deep row is a white slab with dark ink.
      data-ground={deep ? 'paper' : undefined}
      className={`wa-section ${deep ? 'wa-slab bg-[var(--paper)] text-ink' : ''} py-14 sm:py-20 lg:flex lg:min-h-[810px] lg:items-center lg:py-[76px]`}
      data-reveal
    >
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-[182px]">
        <div className={`max-w-[449px] ${flip ? 'lg:order-2 lg:justify-self-start' : ''}`}>
          <h2 className={TYPE.h2}>
            {words ? (
              <>
                {words[0]}
                <span
                  className={
                    deep ? 'text-[color:var(--accent-fill)]' : 'text-[color:var(--blue-hi)]'
                  }
                >
                  {accent}
                </span>
                {words[1]}
              </>
            ) : (
              title
            )}
          </h2>
          {body && <p className={`${TYPE.body} mt-[18px] !text-ink`}>{body}</p>}
          {link && (
            <TextLink className="mt-[34px]" to={link.to} href={link.href} label={link.label} />
          )}
        </div>
        <div className={`wa-feature-media min-w-0 ${flip ? 'lg:order-1' : ''}`}>{media}</div>
      </Container>
    </section>
  )
}
