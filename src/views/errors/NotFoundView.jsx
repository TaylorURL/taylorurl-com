import { Button } from '@components/kit/Button'
import { Container } from '@components/kit/Container'
import { PhoneButton } from '@components/kit/PhoneButton'
import { TYPE } from '@constants/kit/KitStyleConstants'
import SEO from '@components/seo/SEO'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// Generic on purpose: the page is noindex, but tools and source readers still see this text.
const DESCRIPTION = IS_SECOND_SITE
  ? 'That page is not here. Head back to the home page for software built to order, conversion tracking repaired, and outbound email run for you.'
  : 'That page is not here. Head back to the home page for websites, redesigns, hosting, and local search work for Baytown and Houston businesses.'

export default function NotFoundView() {
  return (
    <section className="wa-hero-band flex min-h-[calc(100dvh-var(--nav-height,64px)-2rem)] items-center py-16 sm:py-24">
      <SEO title="Page Not Found" description={DESCRIPTION} path="/404" noIndex />
      <Container className="text-center">
        <h1 className={TYPE.display}>Nothing is at this address.</h1>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
          <Button to="/" className="w-full sm:w-auto">
            Go Home
          </Button>
          <PhoneButton className="w-full sm:w-auto" />
        </div>
      </Container>
    </section>
  )
}
