import { ActionLink } from '@components/site/ActionLink'
import { CallLink } from '@components/site/CallLink'
import { Opening } from '@components/site/Opening'
import SEO from '@components/seo/SEO'
import { COMPANY_PHONE } from '@constants/navigation/NavigationConstants'
import { IS_SECOND_SITE, SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import './NotFoundView.css'

// Generic on purpose: the page is noindex, but tools and source readers still see this text.
const DESCRIPTION = IS_SECOND_SITE
  ? 'That page is not here. Head back to the home page for software built to order, conversion tracking repaired, and outbound email run for you.'
  : 'That page is not here. Head back to the home page for websites, redesigns, hosting, and local search work for Baytown and Houston businesses.'

const HOST = new URL(SITE.origin).host.replace('www.', '')

export default function NotFoundView() {
  return (
    <>
      <SEO title="Page Not Found" description={DESCRIPTION} path="/404" noIndex />
      <Opening
        ground="navy"
        className="tu-lost"
        title="Nothing is at this address."
        actions={
          <>
            <ActionLink to="/">Go Home</ActionLink>
            <CallLink kind="line">{`Call ${COMPANY_PHONE}`}</CallLink>
          </>
        }
      >
        {/* An address bar with the empty part after the slash marked. */}
        <div className="tu-lost-bar" aria-hidden="true">
          {HOST}/<i />
        </div>
      </Opening>
    </>
  )
}
