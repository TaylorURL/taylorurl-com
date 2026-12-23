import SEO from '@components/seo/SEO'
import SecondHome from './parts/SecondHome'
import StudioHome from './parts/StudioHome'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// The head comes from SITE.head through the SEO component's fallback, not from here.
export default function HomeView() {
  return (
    <>
      <SEO path="/" />
      {IS_SECOND_SITE ? <SecondHome /> : <StudioHome />}
    </>
  )
}
