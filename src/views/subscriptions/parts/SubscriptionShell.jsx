import { Button } from '@components/kit/Button'
import { Container } from '@components/kit/Container'
import { CARD, TYPE } from '@constants/kit/KitStyleConstants'
import { useAnnounceGround } from '@hooks/themes/useOnDarkBackground'

/**
 * The card both list pages report into.
 *
 * @param {object} props
 * @param {string} props.heading
 * @param {string} [props.body] - one line of detail, omitted while working
 * @param {import('react').ReactNode} [props.children] - what the reader still
 *   has to do, set between the detail and the two ways onward
 */
export default function SubscriptionShell({ heading, body, children }) {
  useAnnounceGround()

  return (
    <section data-ground="dark" className="glow">
      <Container narrow className="flex min-h-[calc(100dvh-80px)] items-center py-12 sm:py-20">
        <div className={`${CARD} mx-auto w-full max-w-[640px] p-6 sm:p-10`}>
          <h1 className={TYPE.h2}>{heading}</h1>
          {body && <p className={`${TYPE.body} mt-3`}>{body}</p>}
          {children}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button to="/" className="w-full sm:w-auto">
              Return to Home
            </Button>
            <Button to="/contact" variant="secondary" className="w-full sm:w-auto">
              Get in Touch
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
